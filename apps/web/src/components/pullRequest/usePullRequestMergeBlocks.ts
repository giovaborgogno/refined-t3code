import type { EnvironmentPullRequestEntry } from "@t3tools/client-runtime/pull-request-list-merge";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { PullRequestListInput } from "@t3tools/contracts/pullRequest";

import { usePullRequestHostList, type MergedPullRequestListView } from "~/state/pullRequests";
import { pullRequestMergeBlocks, type HostApprovedPullRequests } from "./pullRequestList.logic";

type ListTargets = ReadonlyArray<{
  readonly environmentId: EnvironmentId;
  readonly input: PullRequestListInput;
}>;

const NO_TARGETS: ListTargets = [];
const UNANSWERED: HostApprovedPullRequests = { entries: [], errors: [], truncated: true };

/** Null until every server answered; one that failed says nothing about the rows it misses. */
function approvedAnswer(query: MergedPullRequestListView): HostApprovedPullRequests | null {
  if (query.failed.length > 0) return { ...(query.data ?? UNANSWERED), truncated: true };
  return query.awaitingFirstAnswer ? null : query.data;
}

/**
 * Which of the viewer's own rows the host will not merge yet. One filtered search answers for the
 * whole list: reading each pull request's merge state trips GitHub's burst limit.
 */
export function usePullRequestMergeBlocks(
  own: ReadonlyArray<EnvironmentPullRequestEntry>,
  targetsFor: (input: PullRequestListInput) => ListTargets,
) {
  const undecided = pullRequestMergeBlocks(own, null, null).size > 0;
  const openTargets = undecided
    ? targetsFor({ state: "open", involvement: "authored", filters: { review: "approved" } })
    : NO_TARGETS;
  const openApproved = approvedAnswer(usePullRequestHostList(openTargets));
  // Finished ones only tell whether a repository asks for reviews when no open one does.
  const repositoryUnknown =
    openApproved !== null &&
    [...pullRequestMergeBlocks(own, openApproved, null).values()].includes(null);
  const mergedTargets = repositoryUnknown
    ? targetsFor({ state: "merged", involvement: "authored", filters: { review: "approved" } })
    : NO_TARGETS;
  const mergedApproved = approvedAnswer(usePullRequestHostList(mergedTargets));
  return {
    blocks: pullRequestMergeBlocks(own, openApproved, mergedApproved),
    targets: [...openTargets, ...mergedTargets],
  };
}
