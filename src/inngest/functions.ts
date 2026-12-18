
import {
  createNetwork,
  createState,
} from "@inngest/agent-kit";

import { inngest } from "./client";

import {
  compareAgent,
  logStep,
  makeModel,
  searchAgent,
  supervisor,
  verificationAgent,
  type NetState,
} from "./agents";

import {
  collectListings,
  compareListings,
  finalize,
  verifyCandidates,
} from "@/lib/pipeline";

import {
  connectDB,
  SearchModel,
} from "@/lib/db";

import type { SearchParams } from "@/lib/types";

export const runSearch = inngest.createFunction(
  {
    id: "run-iphone-search",
    retries: 1,
    concurrency: {
      limit: 3,
    },
  },
  {
    event: "iphone/search.requested",
  },
  async ({ event, step }) => {
    const searchId = String(event.data.searchId ?? "");

    if (!searchId) {
      throw new Error("searchId is missing from the event payload");
    }

    const params = await step.run(
      "load-search",
      async () => {
        await connectDB();

        const doc = await SearchModel.findById(searchId).lean();

        if (!doc) {
          throw new Error("Search not found");
        }

        await SearchModel.updateOne(
          { _id: searchId },
          {
            $set: {
              status: "running",
            },
          },
        );

        await logStep(
          searchId,
          "Supervisor",
          "Workflow started.",
        );

        return (
          doc as unknown as {
            params: SearchParams;
          }
        ).params;
      },
    );

    const state = createState<NetState>({
      searchId,
      params,
      notes: [],
      done: {},
    });

    try {
      const network = createNetwork<NetState>({
        name: "iphone-price-finder",
        agents: [
          searchAgent,
          compareAgent,
          verificationAgent,
        ],
        defaultModel: makeModel(),
        router: supervisor,
        defaultState: state,
        maxIter: 8,
      });

      // RUN AGENT NETWORK
      try {
        await network.run(
          `Find the cheapest iPhones. Search parameters: ${JSON.stringify(params)}`,
        );

        await logStep(
          searchId,
          "Supervisor",
          "Agent network finished. Checking workflow stages.",
        );
      } catch (networkError) {
        const message =
          networkError instanceof Error
            ? networkError.message
            : String(networkError);

        await logStep(
          searchId,
          "Supervisor",
          `Agent network error: ${message}. Running unfinished stages as fallback.`,
        );
      }

      const s = state.data;

      // SEARCH FALLBACK
      if (
        !s.done.search ||
        !Array.isArray(s.listings) ||
        s.listings.length === 0
      ) {
        const collected = await step.run(
          "fallback-search",
          async () => {
            const result = await collectListings(params);

            await logStep(
              searchId,
              "Search Agent",
              `Collected ${result.listings.length} priced listings.`,
            );

            return result;
          },
        );

        s.listings = collected.listings;
        s.notes.push(...collected.notes);
        s.done.search = true;
      }

      // COMPARE FALLBACK
      const existingCandidates = Object.values(
        s.candidates ?? {},
      ).flat();

      if (
        !s.done.compare ||
        existingCandidates.length === 0
      ) {
        const compared = await step.run(
          "fallback-compare",
          async () => {
            const result = compareListings(
              s.listings ?? [],
              params,
            );

            await logStep(
              searchId,
              "Compare Agent",
              `${result.unique.length} unique listings.`,
            );

            return {
              candidates: result.candidates,
              breakdown: result.breakdown,
              uniqueCount: result.unique.length,
            };
          },
        );

        s.candidates = compared.candidates;
        s.breakdown = compared.breakdown;
        s.uniqueCount = compared.uniqueCount;
        s.done.compare = true;
      }

      // VERIFICATION FALLBACK
      if (!s.done.verify) {
        const verified = await step.run(
          "fallback-verify",
          async () => {
            const result = await verifyCandidates(
              s.candidates ?? {},
            );

            await logStep(
              searchId,
              "Verification Agent",
              `Checked ${Object.values(result).flat().length} shortlisted links.`,
            );

            return result;
          },
        );

        s.candidates = verified;
        s.done.verify = true;
      }

      // SAVE RESULTS TO MONGODB
      await step.run(
        "save-results",
        async () => {
          const candidates = s.candidates ?? {};

          const allListings = (s.listings ?? []).map(
            (listing) => {
              const verified = Object.values(candidates)
                .flat()
                .find((candidate) => candidate.id === listing.id);

              return {
                ...listing,
                imageUrl:
                  listing.imageUrl ??
                  verified?.imageUrl,
                verification:
                  verified?.verification ??
                  listing.verification,
                flags: [
                  ...new Set([
                    ...(listing.flags ?? []),
                    ...(verified?.flags ?? []),
                  ]),
                ],
              };
            },
          );

          // Restore original listing data, especially imageUrl,
          // before generating the final currency groups.
          const listingsById = new Map(
            allListings.map((listing) => [
              listing.id,
              listing,
            ]),
          );

          const enrichedCandidates = Object.fromEntries(
            Object.entries(candidates).map(
              ([currency, currencyListings]) => [
                currency,
                currencyListings.map((candidate) => {
                  const original = listingsById.get(candidate.id);

                  if (!original) {
                    return candidate;
                  }

                  return {
                    ...original,
                    ...candidate,
                    imageUrl:
                      candidate.imageUrl ??
                      original.imageUrl,
                    verification:
                      candidate.verification ??
                      original.verification,
                    flags: [
                      ...new Set([
                        ...(original.flags ?? []),
                        ...(candidate.flags ?? []),
                      ]),
                    ],
                  };
                }),
              ],
            ),
          );

          const verifiedListings =
            Object.values(enrichedCandidates).flat();

          const { stats, results } = finalize(
            params,
            s.uniqueCount ?? s.listings?.length ?? 0,
            enrichedCandidates,
            s.breakdown ?? [],
            s.notes,
          );

          await connectDB();

          await SearchModel.updateOne(
            { _id: searchId },
            {
              $set: {
                status: "completed",
                stats,
                results,
                listings: allListings,
              },
            },
          );

          await logStep(
            searchId,
            "Supervisor",
            `Search completed. Saved ${allListings.length} listings and ${verifiedListings.length} verified shortlist entries.`,
          );

          return {
            savedListings: allListings.length,
            verifiedListings: verifiedListings.length,
            resultsCount: Object.values(
              results.groups ?? {},
            ).flat().length,
            imagesCount: allListings.filter(
              (listing) => Boolean(listing.imageUrl),
            ).length,
          };
        },
      );

      return {
        success: true,
        searchId,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : String(error);

      await step.run(
        "save-failure",
        async () => {
          await connectDB();

          await SearchModel.updateOne(
            { _id: searchId },
            {
              $set: {
                status: "failed",
                error: message,
              },
            },
          );

          await logStep(
            searchId,
            "Supervisor",
            `Workflow failed: ${message}`,
          );
        },
      );

      throw error;
    }
  },
);
