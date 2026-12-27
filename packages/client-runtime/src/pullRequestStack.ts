import type {
  PullRequestListEntry,
  PullRequestRef,
  PullRequestStack,
} from "@t3tools/contracts/pullRequest";
import type { ThreadPullRequestLink } from "@t3tools/contracts/threadPullRequest";
import { mSource, msg, part, plural, type M } from "gt-i18n";

type StackRow = Pick<PullRequestListEntry, "stack" | "host" | "repository"> & {
  readonly environmentId?: string;
};

/** Names the stack a list row belongs to; null for a pull request on its own. */
export function pullRequestStackKey(row: StackRow): string | null {
  return row.stack === undefined
    ? null
    : `${row.environmentId ?? ""}:${row.host}:${row.repository}`.toLowerCase() +
        `:${row.stack.number}`;
}

/**
 * List rows with the layers of a stack together, top layer first, where the stack's first row
 * stood. A pull request on its own, or the only listed layer, is a run of one.
 */
export function pullRequestStackRuns<Row extends StackRow>(
  rows: ReadonlyArray<Row>,
): ReadonlyArray<readonly [Row, ...Row[]]> {
  const runs: Array<[Row, ...Row[]]> = [];
  const stacks = new Map<string, [Row, ...Row[]]>();
  for (const row of rows) {
    const key = pullRequestStackKey(row);
    const stack = key === null ? undefined : stacks.get(key);
    if (stack !== undefined) {
      stack.push(row);
      continue;
    }
    const run: [Row, ...Row[]] = [row];
    runs.push(run);
    if (key !== null) stacks.set(key, run);
  }
  for (const run of stacks.values()) {
    run.sort((left, right) => (right.stack?.position ?? 0) - (left.stack?.position ?? 0));
  }
  return runs;
}

/** Why a stack cannot merge through a layer; each client words it. */
export type PullRequestStackMergeBlocker =
  | "not-in-stack"
  | "no-open-layers"
  | "closed-layers"
  | "draft-layers"
  | "missing-revisions";

/** The layers a merge through `number` lands, bottom first, with the heads it pins. */
export function pullRequestStackMergeScope(stack: PullRequestStack, number: number) {
  const position = stack.layers.findIndex((layer) => layer.number === number);
  const layers = stack.layers.slice(0, position + 1).filter((layer) => layer.state !== "merged");
  const heads = layers.flatMap((layer) =>
    layer.headSha ? [{ number: layer.number, headSha: layer.headSha }] : [],
  );
  const blocker: PullRequestStackMergeBlocker | null =
    position < 0
      ? "not-in-stack"
      : stack.layers[position]?.state !== "open" || layers.length === 0
        ? "no-open-layers"
        : layers.some((layer) => layer.state !== "open")
          ? "closed-layers"
          : layers.some((layer) => layer.isDraft)
            ? "draft-layers"
            : heads.length !== layers.length
              ? "missing-revisions"
              : null;
  return { position: position + 1, layers, heads, blocker };
}

/** Saved membership supplies navigation while offline, never revisions for a merge. */
export function savedPullRequestStack(
  links: readonly ThreadPullRequestLink[],
  reference: PullRequestRef,
): PullRequestStack | null {
  const matches = links.filter(
    (link) =>
      link.source !== "stack-dismissed" &&
      link.host.toLowerCase() === reference.host?.toLowerCase() &&
      link.repository.toLowerCase() === reference.repository.toLowerCase(),
  );
  const candidates = matches.filter(
    (link) =>
      link.number === reference.number ||
      link.stack?.layers.some((layer) => layer.number === reference.number),
  );
  const newest = [...candidates].sort(
    (a, b) =>
      Date.parse(b.snapshot?.syncedAt ?? b.linkedAt) -
      Date.parse(a.snapshot?.syncedAt ?? a.linkedAt),
  )[0]?.stack;
  if (!newest?.layers.some((layer) => layer.number === reference.number)) return null;
  return {
    ...newest,
    layers: newest.layers.map((layer) => {
      const snapshot = [...matches]
        .filter((link) => link.number === layer.number)
        .sort(
          (a, b) =>
            Date.parse(b.snapshot?.syncedAt ?? b.linkedAt) -
            Date.parse(a.snapshot?.syncedAt ?? a.linkedAt),
        )[0]?.snapshot;
      return {
        number: layer.number,
        headBranch: layer.headBranch,
        state: layer.state,
        ...(snapshot ? { title: snapshot.title, isDraft: snapshot.isDraft } : {}),
      };
    }),
  };
}

/** The list summary describes the layer it was opened from, so another layer's route drops it. */
export function pullRequestLayerParams<Params extends { readonly initialSummary?: unknown }>(
  params: Params,
  number: number,
) {
  const { initialSummary: _, ...layer } = params;
  return { ...layer, number };
}

/** A server that merges stacks only merges one layer alone once the host said it has no stack. */
export function singlePullRequestMergeAllowed(input: {
  readonly supportsStackActions: boolean;
  readonly hasStack: boolean;
  readonly isFresh: boolean;
}) {
  return !input.supportsStackActions || (!input.hasStack && input.isFresh);
}

export function pullRequestStackMergeLabel(
  label: string,
  count: number,
  number: number,
  resolve: M = mSource,
) {
  return resolve(
    msg`${plural(
      { count },
      {
        one: part`${{ label }}, ${{ count }} stack layer through #${{ number }}`,
        other: part`${{ label }}, ${{ count }} stack layers through #${{ number }}`,
      },
    )}`,
  );
}
