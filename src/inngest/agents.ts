
import {
  createAgent,
  createRoutingAgent,
  createTool,
  openai,
  type AgentResult,
} from "@inngest/agent-kit";
import { z } from "zod";

import {
  collectListings,
  compareListings,
  verifyCandidates,
} from "@/lib/pipeline";

import type {
  BreakdownRow,
  Listing,
  SearchParams,
} from "@/lib/types";

import { connectDB, SearchModel } from "@/lib/db";

export interface NetState {
  searchId: string;
  params: SearchParams;
  listings?: Listing[];
  notes: string[];
  uniqueCount?: number;
  candidates?: Record<string, Listing[]>;
  breakdown?: BreakdownRow[];
  done: {
    search?: boolean;
    compare?: boolean;
    verify?: boolean;
  };
}

const AGENT_IDS = [
  "search_agent",
  "compare_agent",
  "verification_agent",
  "done",
] as const;

type AgentId = (typeof AGENT_IDS)[number];

const AGENT_SET = new Set<string>(AGENT_IDS);

export const makeModel = () => {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  return openai({
    model: process.env.OPENROUTER_MODEL ?? "openrouter/free",
    apiKey,
    baseUrl: "https://openrouter.ai/api/v1",
    defaultParameters: {
      temperature: 0,
    },
  });
};

export async function logStep(
  searchId: string,
  agent: string,
  message: string,
) {
  await connectDB();

  await SearchModel.updateOne(
    { _id: searchId },
    {
      $push: {
        steps: {
          agent,
          message,
          at: new Date().toISOString(),
        },
      },
    },
  );
}

function withoutStrict<T extends object>(
  tool: T,
): T & { strict: false } {
  return Object.assign(tool, { strict: false as const });
}

const note = z.object({
  note: z
    .string()
    .optional()
    .describe("One short sentence explaining why you are calling this tool"),
});

const isolateTurn = {
  onStart: async ({
    prompt,
  }: {
    prompt: AgentResult["prompt"];
  }) => ({
    prompt: prompt ?? [],
    history: [],
    stop: false,
  }),
};

// SEARCH TOOL
export const searchTool = withoutStrict(
  createTool({
    name: "run_market_search",
    description:
      "Searches Google via Serper in every selected country and condition. Call once.",
    parameters: note,

    handler: async (_input, { network }) => {
      const s = network.state.data;

      const r = await collectListings(s.params);

      await logStep(
        s.searchId,
        "Search Agent",
        `Collected ${r.listings.length} priced listings across ${s.params.countries.length} countries.`,
      );

      s.listings = r.listings;
      s.notes.push(...r.notes);
      s.done.search = true;

      return {
        listingsFound: r.listings.length,
        warnings: r.notes.length,
      };
    },
  }),
);

// COMPARE TOOL
export const compareTool = withoutStrict(
  createTool({
    name: "compare_listings",
    description:
      "Removes duplicates, groups listings and ranks the cheapest within each currency. Requires search to be done.",
    parameters: note,

    handler: async (_input, { network }) => {
      const s = network.state.data;

      if (!s.done.search) {
        throw new Error("Search must finish before comparison.");
      }

      const r = compareListings(
        s.listings ?? [],
        s.params,
      );

      await logStep(
        s.searchId,
        "Compare Agent",
        `${r.unique.length} unique listings. Ranked the cheapest within each currency.`,
      );

      s.candidates = r.candidates;
      s.breakdown = r.breakdown;
      s.uniqueCount = r.unique.length;
      s.done.compare = true;

      return {
        uniqueListings: r.unique.length,
        currencies: Object.keys(r.candidates),
      };
    },
  }),
);

// VERIFICATION TOOL
export const verifyTool = withoutStrict(
  createTool({
    name: "verify_links",
    description:
      "Checks whether shortlisted product URLs respond. Requires comparison to be finished.",
    parameters: note,

    handler: async (_input, { network }) => {
      const s = network.state.data;

      if (!s.done.compare) {
        throw new Error("Comparison must finish before verification.");
      }

      const verified = await verifyCandidates(
        s.candidates ?? {},
      );

      const count = Object.values(verified).flat().length;

      await logStep(
        s.searchId,
        "Verification Agent",
        `Checked ${count} shortlisted links.`,
      );

      s.candidates = verified;
      s.done.verify = true;

      return {
        checked: count,
      };
    },
  }),
);

const rules = `
Never invent product names, prices or URLs.
Use your assigned tool exactly once.
After the tool returns, reply with one short sentence.
`;

// SEARCH AGENT
export const searchAgent = createAgent<NetState>({
  name: "search_agent",
  description:
    "Searches Google via Serper for iPhones in selected countries and conditions.",

  system: `You are the Search Agent.
Call run_market_search exactly once.
${rules}`,

  model: makeModel(),
  tools: [searchTool],
  tool_choice: "run_market_search",
  lifecycle: isolateTurn,
});

// COMPARE AGENT
export const compareAgent = createAgent<NetState>({
  name: "compare_agent",
  description:
    "Deduplicates listings, groups them and ranks the cheapest products.",

  system: `You are the Compare Agent.
Call compare_listings exactly once.
${rules}`,

  model: makeModel(),
  tools: [compareTool],
  tool_choice: "compare_listings",
  lifecycle: isolateTurn,
});

// VERIFICATION AGENT
export const verificationAgent = createAgent<NetState>({
  name: "verification_agent",
  description:
    "Checks shortlisted product URLs and flags suspicious or unavailable links.",

  system: `You are the Verification Agent.
Call verify_links exactly once.
${rules}
Never claim stock or authenticity without evidence.`,

  model: makeModel(),
  tools: [verifyTool],
  tool_choice: "verify_links",
  lifecycle: isolateTurn,
});

// SUPERVISOR ROUTING
const ALIASES: Record<string, AgentId> = {
  search: "search_agent",
  search_agent: "search_agent",
  compare: "compare_agent",
  compare_agent: "compare_agent",
  verify: "verification_agent",
  verification: "verification_agent",
  verification_agent: "verification_agent",
  done: "done",
};

export function nextRequiredAgent(
  done: NetState["done"],
): AgentId {
  if (!done.search) return "search_agent";
  if (!done.compare) return "compare_agent";
  if (!done.verify) return "verification_agent";

  return "done";
}

function normalizeAgent(
  raw: string,
): AgentId | undefined {
  const key = raw.trim().toLowerCase().replace(/\s+/g, "_");

  const mapped = ALIASES[key];

  if (mapped) return mapped;

  return AGENT_SET.has(key)
    ? (key as AgentId)
    : undefined;
}

function routedAgentName(
  result: AgentResult,
): string | undefined {
  const call = result.toolCalls?.[0];

  if (!call) return undefined;

  if (call.tool?.name === "done") {
    return "done";
  }

  const content = call.content;

  if (typeof content === "string" && content.trim()) {
    return content;
  }

  if (content && typeof content === "object") {
    const data = (
      content as { data?: unknown }
    ).data;

    if (typeof data === "string" && data.trim()) {
      return data;
    }
  }

  const input = call.tool?.input as
    | Record<string, unknown>
    | undefined;

  for (const value of [input?.agent, input?.name]) {
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }

  return undefined;
}

// AI SUPERVISOR
export const supervisor = createRoutingAgent<NetState>({
  name: "supervisor",

  description:
    "AI Supervisor that coordinates specialist agents and manages their workflow.",

  model: makeModel(),

  system: ({ network }) => {
    const done = network?.state.data.done ?? {};
    const required = nextRequiredAgent(done);

    return `You are the AI Supervisor of an iPhone price-finding team.

Your responsibility is to select the next specialist agent.

You MUST call select_next_agent.

Workflow:
1. If search is not finished, select search_agent.
2. If search is finished but comparison is not, select compare_agent.
3. If comparison is finished but verification is not, select verification_agent.
4. If all stages are finished, select done.

Current progress:
search=${!!done.search}
compare=${!!done.compare}
verification=${!!done.verify}

The next required agent is ${required}.

Rules:
- Always call select_next_agent.
- Never call specialist tools directly.
- Never skip a stage.
- Never repeat a completed stage.
- Allowed values: search_agent, compare_agent, verification_agent, done.`;
  },

  tools: [
    withoutStrict(
      createTool({
        name: "select_next_agent",

        description:
          "Selects the next specialist agent or finishes the workflow.",

        parameters: z.object({
          agent: z.enum(AGENT_IDS),

          reason: z
            .string()
            .optional()
            .describe("One sentence explaining this routing decision"),
        }),

        handler: async ({ agent }) => agent,
      }),
    ),
  ],

  tool_choice: "select_next_agent",

  lifecycle: {
    ...isolateTurn,

    onRoute: ({ result, network }) => {
      const required = nextRequiredAgent(
        network?.state.data.done ?? {},
      );

      const picked = routedAgentName(result);
      const normalized = picked
        ? normalizeAgent(picked)
        : undefined;

      const chosen =
        normalized === required
          ? normalized
          : required;

      if (chosen === "done") {
        return undefined;
      }

      return [chosen];
    },
  },
});
