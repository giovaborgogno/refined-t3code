import { type EnvironmentPullRequestEntry } from "@t3tools/client-runtime/pull-request-list-merge";
import { T, useGT, Var } from "gt-react";
import { TriangleIcon } from "lucide-react";
import { Children, type ReactNode } from "react";

import { CompactRelativeTime } from "~/components/RelativeTime";
import { cn } from "~/lib/utils";
import { textDirection } from "~/textDirection";

import { ConventionalTitle } from "./ConventionalTitle";
import { PULL_REQUEST_PAGE_ROW_CLASS, PULL_REQUEST_ROW_CLASS } from "./PullRequestListRow";
import { PullRequestGlyph } from "./pullRequestIcons";

/** The layers of one stack under a row of their own, top layer first and joined by a line. */
export function PullRequestStackRows({
  number,
  layers,
  expanded,
  onToggle,
  children,
}: {
  number: number;
  /** Top layer first. */
  layers: ReadonlyArray<EnvironmentPullRequestEntry>;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const gt = useGT();
  const bottom = layers.at(-1);
  const updatedAt = layers.reduce(
    (newest, { updatedAt }) => (updatedAt > newest ? updatedAt : newest),
    "",
  );
  return (
    <div role="group" aria-label={gt`Stack #${{ number }}`}>
      <div className="flex items-center rounded-md hover:bg-accent/60">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className={cn(PULL_REQUEST_ROW_CLASS, PULL_REQUEST_PAGE_ROW_CLASS)}
        >
          <span className="flex w-4 shrink-0 justify-center text-muted-foreground">
            <PullRequestGlyph.stack aria-hidden className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <span className="shrink-0">
              <T>
                Stack #<Var>{number}</Var>
              </T>
            </span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground/70">
              {layers.length}
            </span>
            <TriangleIcon
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 fill-current text-muted-foreground opacity-60 transition-transform",
                expanded ? "rotate-180" : "rotate-90",
              )}
            />
            {!expanded && bottom ? (
              <span
                className="truncate-fade min-w-0 text-muted-foreground"
                dir={textDirection(bottom.title)}
              >
                <ConventionalTitle title={bottom.title} />
              </span>
            ) : null}
          </span>
          <span className="min-w-7 shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground">
            <CompactRelativeTime timestamp={updatedAt} />
          </span>
        </button>
      </div>
      {expanded
        ? Children.map(children, (row, index) => (
            <div className="relative ps-6">
              <span
                aria-hidden
                className="pointer-events-none absolute start-5 top-0 h-1/2 w-3 rounded-es-md border-s border-b border-border"
              />
              {index < layers.length - 1 ? (
                <span
                  aria-hidden
                  className="pointer-events-none absolute start-5 inset-y-0 border-s border-border"
                />
              ) : null}
              {row}
            </div>
          ))
        : null}
    </div>
  );
}
