import { guideTitle } from "../guide/guideTopics";
import { buildPath } from "../routing/route";
import type { Route } from "../routing/route";
import type { Crumb } from "../shell/breadcrumb";
import type { TeamRole } from "../workspace/useWorkspace";

// Where the user is, as the assistant reads it: the page, its trail, and what they may do there. Sent with each
// question so "how do I do this here" is answered for this page.

export type PageContextInput = {
  route: Route;
  crumbs: readonly Crumb[];
  /** A board is open in the editor (a new board's draft has no route of its own). */
  editing: boolean;
  personal: boolean;
  /** The active space is the Inspiration showcase. */
  showcase: boolean;
  role: TeamRole | null;
  isAdmin: boolean;
};

const STATS_PAGES = { stats: "the stats dashboard", highlights: "the highlights player", report: "the match report" };

/** What the page is, in the guide's words. */
export function pageName(route: Route, editing: boolean): string {
  if (editing) return "The board editor, editing a board's draft";

  switch (route.kind) {
    case "root":
    case "library":
      return "All Boards, the space's library";
    case "note":
      return "A note page";
    case "board":
      return "A board's view";
    case "printBoard":
    case "printNote":
    case "printGame":
      return "A print view";
    case "games":
      return "The team's Games list";
    case "game":
      return route.tab === "rotations" ? "A game page, on its Rotations tab" : "A game page, on its Overview tab";
    case "set":
      return "The stats tracker, recording a set";
    case "stats":
      return `${route.gameIds.length === 1 ? "A game page" : "A page for several games"}, showing ${STATS_PAGES[route.view]}`;
    case "settings":
      return "Account settings";
    case "terms":
      return "The Terms & Privacy page";
    case "guide":
      return `The user guide${route.topic ? `, on "${guideTitle(route.topic) ?? route.topic}"` : ""}`;
    case "team":
      return "The team page (members, invite links, and the roster)";
    case "admin":
      return `The admin panel, on ${route.sub}`;
    case "notFound":
      return "A page that was not found";
  }
}

/** The context block the assistant receives with a question. */
export function pageContext({ route, crumbs, editing, personal, showcase, role, isAdmin }: PageContextInput): string {
  const access = personal
    ? "in their own Personal space, where they can do everything"
    : showcase
      ? role === "coach"
        ? "a curator of the Inspiration showcase, so they can edit it"
        : "in the Inspiration showcase, which everyone may browse and copy from; only its curators edit it"
      : role === "coach"
        ? "a coach of this team"
        : role === "player"
          ? "a player in this team, so they view its boards and stats but cannot edit them"
          : isAdmin
            ? "a global admin, not on this team, so they can still do everything here"
            : "not a member of this space";

  return [
    `Page: ${pageName(route, editing)}`,
    crumbs.length > 0 && `Trail: ${crumbs.map((c) => c.label).join(" › ")}`,
    `Path: ${buildPath(route)}`,
    `User: ${access}${isAdmin && (personal || showcase || role) ? "; also a global admin, who can do everything" : ""}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** A few questions worth asking on this page, for the empty conversation. */
export function suggestions(route: Route, editing: boolean): string[] {
  if (editing) return ["How do I add another step?", "How do I draw an arrow?", "How do I set a rotation?"];

  switch (route.kind) {
    case "board":
      return ["How do I share this board?", "How do I turn this into an animation?", "How do I print it?"];
    case "note":
      return ["How do I add boards to this note?", "How do I nest this note under another?", "Who can see this note?"];
    case "games":
      return ["How do I plan a new game?", "How do I add players to the roster?", "How do I import set files?"];
    case "game":
      return ["How do I set the starting rotation?", "How do I record a set?", "How do I print rotation slips?"];
    case "set":
      return ["How do I mark a touch?", "How do I fix a wrong entry?", "What does Draft with AI do?"];
    case "stats":
      return ["How do I filter by player?", "How do I make a highlight reel?", "How do I download the report?"];
    case "team":
      return ["How do I invite a player?", "How do I make someone a coach?", "How do I import my roster?"];
    default:
      return ["How do I make my first board?", "What is a note for?", "How do I invite my team?"];
  }
}
