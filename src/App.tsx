import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import { Ellipsis, Settings } from "lucide-react";

import { createBoard } from "./boards/operations";
import type { Board } from "./boards/types";
import { COMMIT_CONFLICT, useBoards } from "./boards/useBoards";
import { ExportMenu } from "./bundle/ExportMenu";
import { ImportDialog } from "./bundle/ImportDialog";
import { ReplaceBoardDialog } from "./bundle/ReplaceBoardDialog";
import { bundleFilename, toBundle } from "./bundle/serialize";
import type { Bundle } from "./bundle/types";
import { useBundleExport } from "./bundle/useBundleExport";
import { useDraftPreviewRoute } from "./bundle/useDraftPreviewRoute";
import { BoardActionsMenu } from "./editor/BoardActionsMenu";
import { BoardEditor } from "./editor/BoardEditor";
import { clearDraftBackup, loadDraftBackup } from "./editor/draftBackup";
import { BoardView } from "./editor/BoardView";
import { GamePage } from "./games/GamePage";
import { GameShareView } from "./games/GameShareView";
import { useGameShareRoute } from "./games/useGameShareRoute";
import { GamesPage } from "./games/GamesPage";
import { useGames } from "./games/useGames";
import { useRoster } from "./games/useRoster";
import { useSetLinks } from "./games/useSetLinks";
import type { Game } from "./games/types";
import { localSets, newSetData, rotationLineup, withGameMeta, withLineup } from "./stats/gameSets";
import { ImportSetsDialog } from "./stats/import/ImportSetsDialog";
import { addSet, deleteSet, finishSet, importSet, loadSetData, saveSetScore } from "./stats/sets";
import type { SetSummary } from "./stats/types";
import { readBackup, writeBackup } from "./stats/sync/setSync";
import { downloadSet, startSet } from "./stats/sync/useSetSync";
import { SetPage } from "./stats/tracker/SetPage";
import { useGameSets } from "./stats/useGameSets";
import { BoardHistory } from "./history/BoardHistory";
import { NoteHistory } from "./history/NoteHistory";
import { Library } from "./library/Library";
import { allTags } from "./library/items";
import type { Selection } from "./library/selection";
import { appendBoardToBlocks, subtreeIds } from "./notes/operations";
import { AppearsIn } from "./notes/AppearsIn";
import { NoteEditor } from "./notes/NoteEditor";
import { NoteView } from "./notes/NoteView";
import { useNotes } from "./notes/useNotes";
import type { Note } from "./notes/types";
import { useTheme } from "./theme/useTheme";
import { IconButton } from "./ui/IconButton";
import { Menu, MenuItem, MenuSeparator } from "./ui/Menu";
import { TooltipProvider } from "./ui/Tooltip";
import { useConfirm } from "./ui/useConfirm";
import { useAuth } from "./auth/useAuth";
import { LandingPage } from "./landing/LandingPage";
import { Sandbox } from "./landing/Sandbox";
import { AuthModal } from "./landing/AuthModal";
import { closeTry, openTry, useTryRoute } from "./landing/useTryRoute";
import { SetPassword } from "./auth/SetPassword";
import { ResetPassword } from "./auth/ResetPassword";
import { isInviteLanding } from "./auth/inviteLanding";
import { LegalView } from "./legal/LegalView";
import { Button } from "./ui/Button";
import { cx, MUTED, PAGE_WIDTH } from "./ui/styles";
import { TeamPage } from "./team/TeamPage";
import { FeedbackDialog } from "./feedback/FeedbackDialog";
import { AskButton } from "./assistant/AskButton";
import { AssistantPanel } from "./assistant/AssistantPanel";
import { pageContext, suggestions } from "./assistant/pageContext";
import { useAssistant } from "./assistant/useAssistant";
import { InviteDialog } from "./team/InviteDialog";
import { AdminPage } from "./admin/AdminPage";
import { SettingsPage } from "./account/SettingsPage";
import { NameSetup } from "./account/NameSetup";
import { deleteAccount } from "./supabase/deleteAccount";
import { useWorkspace } from "./workspace/useWorkspace";
import { sameSpace } from "./workspace/space";
import type { Space } from "./workspace/space";
import { useShareRoute } from "./sharing/useShareRoute";
import { ShareView } from "./sharing/ShareView";
import { useGrantRoute } from "./sharing/useGrantRoute";
import { GrantAccept } from "./sharing/GrantAccept";
import { clearInvite, useInviteRoute } from "./invites/useInviteRoute";
import { useInvitePreview } from "./invites/useInvitePreview";
import { AccessManager } from "./sharing/AccessManager";
import { NoteAccessManager } from "./sharing/NoteAccessManager";
import { CopyToMenu } from "./sharing/CopyToMenu";
import type { CopyTarget } from "./sharing/CopyToMenu";
import { copyBoardToSpace, fetchBoardById } from "./sharing/share";
import { useRoute } from "./routing/useRoute";
import { buildPath, routeSpace } from "./routing/route";
import type { StatsView } from "./routing/route";
import type { StatsTab } from "./stats/StatsPage";
import { NotFound } from "./routing/NotFound";
import {
  boardPrintRoute,
  boardRoute,
  canonicalRoute,
  findTeamId,
  findNoteId,
  gameRoute,
  gamesRoute,
  printGameRoute,
  setRoute,
  statsRoute,
  libraryRoute,
  routeSpaceForSpace,
  spaceForRouteSpace,
  teamRoute,
  notePrintRoute,
  noteRoute,
} from "./routing/links";
import { BoardPrint } from "./print/BoardPrint";
import { PrintView } from "./print/PrintView";
import { NotePrint } from "./print/NotePrint";
import { GamePrint } from "./print/GamePrint";
import { AppShell } from "./shell/AppShell";
import { BrandLockup } from "./shell/BrandMark";

import { Sidebar } from "./shell/Sidebar";
import { SidebarRail } from "./shell/SidebarRail";
import { TopBar } from "./shell/TopBar";
import { AvatarMenu } from "./shell/AvatarMenu";
import { breadcrumbs } from "./shell/breadcrumb";
import { useSidebarMode } from "./shell/useSidebarMode";
import { SidePanel } from "./ui/SidePanel";

// The stats, highlights, and report are heavy (YouTube, Chart.js, jsPDF); only load them when opened.
const GameStats = lazy(() => import("./stats/GameStats").then((m) => ({ default: m.GameStats })));
// The guide's text is long and read now and then: load it with its page.
const GuidePage = lazy(() => import("./guide/GuidePage").then((m) => ({ default: m.GuidePage })));

// The page background: a radial glow over the theme base, used by the full-screen gates (loading, error).
// The authenticated shell paints its own matching background in AppShell.
const BG =
  "flex min-h-[100dvh] flex-col [background:var(--app-backdrop)] transition-[background-color] duration-[400ms]";

// The dev-only draft preview (`#/preview`) lazy-loads behind the DEV check, so its drafts/ glob — and
// every draft's contents — tree-shakes out of the production bundle entirely.
const DraftPreview = import.meta.env.DEV
  ? lazy(() => import("./bundle/DraftPreview").then((m) => ({ default: m.DraftPreview })))
  : null;

// Whether two boards carry the same authored content, ignoring the server-stamped/volatile fields a
// draft backup and its saved board always differ on (`updatedAt`, stamped per write, and the
// `currentRevisionId` the commit advances). Drives the clock-skew-immune draft-restore decision.
function sameBoardContent(a: Board, b: Board): boolean {
  const strip = ({ updatedAt: _u, currentRevisionId: _r, ...rest }: Board) => rest;

  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

// The note page's overflow menu, composed directly here (not through ExportMenu, which the library still
// uses) so it can hold the canonical action order shared with the board menu: Manage access (owner) and
// History, a separator, then Print and the JSON export, a separator, then Delete (owner). useBundleExport
// drives the JSON items so they cannot drift from the board menu's.
type NoteActionsMenuProps = {
  isOwner: boolean;
  bundle: () => Bundle;
  filename: string;
  onManageAccess: () => void;
  onViewHistory: () => void;
  onPrint: () => void;
  onDelete: () => void;
};

function NoteActionsMenu({
  isOwner,
  bundle,
  filename,
  onManageAccess,
  onViewHistory,
  onPrint,
  onDelete,
}: NoteActionsMenuProps): JSX.Element {
  const { copied, copy, download } = useBundleExport(bundle, filename);

  return (
    <Menu
      tooltip="More actions"
      trigger={
        <IconButton variant="control" aria-label="Note actions">
          <Ellipsis size={16} aria-hidden="true" />
        </IconButton>
      }
    >
      {isOwner && <MenuItem onClick={onManageAccess}>Manage access…</MenuItem>}
      <MenuItem onClick={onViewHistory}>History…</MenuItem>
      <MenuSeparator />
      <MenuItem onClick={onPrint}>Print…</MenuItem>
      <MenuItem closeOnClick={false} onClick={copy}>
        {copied ? "Copied" : "Copy JSON"}
      </MenuItem>
      <MenuItem onClick={download}>Download JSON</MenuItem>
      {isOwner && (
        <>
          <MenuSeparator />
          <MenuItem onClick={onDelete}>
            <span className="text-danger">Delete note…</span>
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

// The URL is the single source of truth for navigation: the active space, the browse selection, and the
// open board are all derived from the path-based route. A draft (the editor's working copy) and the
// note-editing toggle are the only navigation state not in the URL. App wires the stores together and
// renders the persistent shell; the share and invite hash links still win over everything.

export function App(): JSX.Element {
  const [theme, themePreference, setThemePreference] = useTheme();
  const { user, loading, signOut, recovering, clearRecovery } = useAuth();
  const workspace = useWorkspace();
  const shareToken = useShareRoute();
  const gameShareToken = useGameShareRoute();
  const inviteToken = useInviteRoute();
  const grantToken = useGrantRoute();
  const tryOpen = useTryRoute();
  const draftPreviewOpen = useDraftPreviewRoute() && import.meta.env.DEV;
  const { route, navigate } = useRoute();
  // A signed-in visitor's invite link floats the shared surface over the app, so resolve its preview here
  // (only while signed in; a logged-out visitor's landing resolves its own). The fetch happens once.
  const inviteState = useInvitePreview(user ? inviteToken : null);

  // A share or invite link rides the hash and owns the whole screen (it opens with or without an account),
  // a grant link rides it too (but only once signed in), the no-account "Try it" sandbox rides it as well,
  // and the dev-only draft preview rides it inside the shell, so the path router stays dormant while one is
  // active: its effects must not navigate the hash.
  const hashRoute =
    shareToken !== null ||
    gameShareToken !== null ||
    inviteToken !== null ||
    grantToken !== null ||
    tryOpen ||
    draftPreviewOpen;

  // Hold content loads until the workspace has resolved the landing space, so the app does not fetch the
  // personal space and then immediately re-fetch the defaulted team.
  const space = workspace.loading ? null : workspace.activeSpace;

  const {
    boards,
    loading: boardsLoading,
    error: boardsError,
    addBoard,
    deleteBoard,
    updateBoard,
  } = useBoards(space, workspace.isAdmin, workspace.activeRole);
  const notes = useNotes(space, workspace.isAdmin, workspace.activeRole);
  const { confirm, confirmWith, dialog } = useConfirm();

  const [draft, setDraft] = useState<Board | null>(null);
  // Bumped when a backup restore replaces the draft in place, so the keyed editor remounts on it.
  const [draftRevision, setDraftRevision] = useState(0);
  // The note page a new draft was created from: its first commit appends the board to that note's
  // document. Null for a board created from the library or an edit of an existing board.
  const [draftNoteId, setDraftNoteId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [passwordReady, setPasswordReady] = useState(false);
  const [managingAccess, setManagingAccess] = useState(false);
  const [managingNoteAccess, setManagingNoteAccess] = useState(false);
  const [importing, setImporting] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const assistant = useAssistant();
  const [missingBoardId, setMissingBoardId] = useState<string | null>(null);

  // Below the full-sidebar width the navigation lives in an overlay: expanded from the rail's Notes
  // toggle, or from the drawer toggle in the top bar. Anything picked inside it closes it.
  const sidebarMode = useSidebarMode();
  const [navOpen, setNavOpen] = useState(false);

  if (sidebarMode === "full" && navOpen) setNavOpen(false);

  const activeSpace = workspace.activeSpace;
  const teams = workspace.teams;
  const otherTeams = workspace.otherTeams;
  const showcase = workspace.showcase;
  // Routing resolves team slugs across every reachable team: an admin may be in a non-member team's
  // space, and everyone may be in the showcase space.
  const allTeams = useMemo(
    () => [...teams, ...otherTeams, ...(showcase ? [showcase] : [])],
    [teams, otherTeams, showcase]
  );
  const personal = activeSpace.kind === "personal";
  const setActiveSpace = workspace.setActiveSpace;

  // The games surfaces load the team's games and roster; every other route leaves both unloaded.
  const gamesTeamId =
    route.kind === "games" ||
    route.kind === "game" ||
    route.kind === "printGame" ||
    route.kind === "set" ||
    route.kind === "stats"
      ? findTeamId(allTeams, route.teamSlug)
      : null;
  const games = useGames(gamesTeamId);
  const roster = useRoster(gamesTeamId);
  const gamesTeamName = allTeams.find((t) => t.teamId === gamesTeamId)?.teamName ?? "Team";
  const gameIds = useMemo(() => games.games.map((g) => g.id), [games.games]);
  const gameSets = useGameSets(gameIds);
  const setLinks = useSetLinks(games.games, roster.players, games.saveGame, gameSets.reload);
  const [importingSets, setImportingSets] = useState<{ intoGameId?: string } | null>(null);
  // The set open in the tracker, with its game and team as they were when it opened: the tracker stays up
  // through a sign-out (it keeps recording into this browser), when the workspace and its stores empty.
  // One held from a local copy alone (`fromBackup`) gives way to the loaded game once the workspace is there.
  const [heldSet, setHeldSet] = useState<{
    setId: string;
    game: Game;
    teamName: string;
    userId?: string;
    fromBackup?: boolean;
    /** Whether the set was finished when its summary was last seen, for once the stores empty. */
    finished?: boolean;
  } | null>(null);
  // The tracker's focus mode: the set page alone, without the sidebar and top bar.
  const [trackerFocus, setTrackerFocus] = useState(false);
  // The tracker lays out as panes filling the window wherever the screen is wide enough for a sidebar or rail.
  const trackerPanes = sidebarMode !== "drawer";
  // So do the highlights, which share the tracker's focus mode.
  const highlightsPanes = trackerPanes && route.kind === "stats" && route.view === "highlights";

  // Selection, open board, and edit mode are all read off the current route.
  const selection: Selection =
    route.kind === "note" ? { kind: "note", id: findNoteId(notes.notes, route.noteSlug) ?? "" } : { kind: "all" };
  const openId = route.kind === "board" ? route.boardId : null;
  const openBoard = openId !== null ? (boards.find((b) => b.id === openId) ?? null) : null;
  const editing = route.kind === "board" && route.edit;

  // History is a per-content surface; leaving the open board or note closes it. Reset during render, the
  // same way the draft is reconciled below.
  const contentKey =
    route.kind === "board" ? `b:${openId}` : route.kind === "note" ? `n:${route.noteSlug}` : route.kind;
  const [history, setHistory] = useState({ open: false, key: contentKey });

  if (history.key !== contentKey) setHistory({ open: false, key: contentKey });

  const viewingHistory = history.open;
  const setViewingHistory = (open: boolean) => setHistory({ open, key: contentKey });

  // Who may create in the active space: its owner (personal), an admin, or a coach of the active team.
  // Whether a specific board may be edited is its own derived capability (editor or owner). RLS enforces
  // all of this server-side; these flags only keep the UI honest.
  const canEdit = personal || workspace.isAdmin || workspace.activeRole === "coach";
  const routeGame = route.kind === "set" ? games.games.find((g) => g.id === route.gameId) : undefined;
  // A set recorded in this browser carries its game, so it reopens even while the server is out of reach.
  const routeSetId = route.kind === "set" ? route.setId : null;
  const routeBackup = useMemo(() => (routeSetId ? readBackup(localStorage, routeSetId) : null), [routeSetId]);
  const canEditBoard = (b: Board): boolean => b.capability === "editor" || b.capability === "owner";
  const canEditNote = (n: Note): boolean => n.capability === "editor" || n.capability === "owner";

  const editableBoard = editing && openBoard && canEditBoard(openBoard) ? openBoard : null;

  // Reconcile the draft (the editor's working copy) with the route during render: drop it when the URL
  // leaves edit mode (so the back button exits the editor), and seed it from the board when an edit URL
  // is opened directly. Adjusting state during render is React's recommended alternative to an effect
  // here; it converges in one extra render and avoids the cascading renders of a reactive effect.
  if (!editing && draft !== null) {
    setDraft(null);
    setDraftNoteId(null);
  } else if (editableBoard !== null && (draft === null || draft.id !== editableBoard.id)) setDraft(editableBoard);

  // Reconcile the note edit session against the route, the same way as the board draft above: drop it
  // when the route no longer shows the note being edited, so leaving a note mid-edit ends the session
  // (Back exits the editor) and a stale session never silently reopens on returning to the note.
  if (editingNoteId !== null && !(selection.kind === "note" && selection.id === editingNoteId)) setEditingNoteId(null);

  const showEditor = editing && draft !== null && draft.id === openId;

  // Whether the active space already matches the route's space. Until it does (a deep link or the landing
  // redirect is still aligning the space), the loaded boards belong to a different library, so resolving a
  // board id against them would be wrong — wait for the space-sync effect to catch up first.
  const target = routeSpace(route);
  const spaceReady = target === null || sameSpace(spaceForRouteSpace(target, allTeams), activeSpace);

  // A board URL whose id the matched space's list does not hold, and which is not a fresh, uncommitted draft.
  const needsBoardLookup =
    spaceReady && route.kind === "board" && openBoard === null && !(draft !== null && draft.id === route.boardId);

  if (!needsBoardLookup && missingBoardId !== null) setMissingBoardId(null);

  const homeRoute = () => libraryRoute(activeSpace, allTeams);

  if (route.kind === "set" && user) {
    const held = heldSet?.setId === route.setId ? heldSet : null;

    if (spaceReady && routeGame) {
      if (canEdit && (!held || held.fromBackup))
        setHeldSet({ setId: route.setId, game: routeGame, teamName: gamesTeamName, userId: user.id });
      else if (!canEdit && held?.fromBackup) setHeldSet(null);
    } else if (!held && routeBackup?.context?.userId === user.id)
      setHeldSet({ setId: route.setId, ...routeBackup.context, fromBackup: true });
  }
  if (route.kind !== "set" && heldSet) setHeldSet(null);
  if (route.kind !== "set" && !highlightsPanes && trackerFocus) setTrackerFocus(false);

  const heldSummary = heldSet ? gameSets.sets.find((s) => s.id === heldSet.setId) : undefined;

  if (heldSet && heldSummary && heldSet.finished !== heldSummary.finished)
    setHeldSet({ ...heldSet, finished: heldSummary.finished });

  const heldNumber = heldSummary?.setNumber || routeBackup?.data.meta.setNumber;
  const crumbs = breadcrumbs(
    route,
    allTeams,
    notes.notes,
    boards,
    heldSet ? [heldSet.game, ...games.games] : games.games,
    heldNumber ? `Set ${heldNumber}` : undefined
  );
  /** The number after every set the game has, on the server or only in this browser. */
  const nextSetNumber = (gameId: string): number =>
    Math.max(
      0,
      ...gameSets.sets.filter((s) => s.gameId === gameId).map((s) => s.setNumber),
      ...[...localSets(gameId).values()].map((b) => parseInt(b.data.meta.setNumber, 10) || 0)
    ) + 1;
  // The open set in the tracker, built here so the signed-out shell below renders the very same element.
  const setPage =
    route.kind === "set" && heldSet ? (
      <SetPage
        key={heldSet.setId}
        setId={heldSet.setId}
        game={heldSet.game}
        teamName={heldSet.teamName}
        userId={heldSet.userId}
        finished={heldSummary?.finished ?? heldSet.finished ?? false}
        signedIn={user !== null}
        focus={trackerFocus}
        onFocus={setTrackerFocus}
        panes={trackerPanes}
        onBack={() => navigate(gameRoute(heldSet.game.teamId, allTeams, heldSet.game.id))}
        onNextSet={(next) =>
          navigate(
            setRoute(
              heldSet.game.teamId,
              allTeams,
              heldSet.game.id,
              startSet(
                { game: heldSet.game, teamName: heldSet.teamName, userId: heldSet.userId },
                withLineup(
                  {
                    ...next,
                    meta: {
                      ...next.meta,
                      setNumber: String(
                        Math.max(nextSetNumber(heldSet.game.id), parseInt(next.meta.setNumber, 10) || 0)
                      ),
                    },
                  },
                  rotationLineup(heldSet.game, roster.players)
                )
              )
            )
          )
        }
        onStatsSaved={gameSets.reload}
        onFinish={async (finished) => {
          const { error } = await finishSet(heldSet.setId, finished);

          if (error) void confirm({ title: "Couldn’t change the set", description: error, confirmLabel: "OK" });
          gameSets.reload();

          return !error;
        }}
      />
    ) : null;

  // Follow the URL's space: when the route names a different library than the active one, switch to it.
  useEffect(() => {
    const spaceTarget = routeSpace(route);

    if (hashRoute || !user || !spaceTarget) return;

    const next = spaceForRouteSpace(spaceTarget, allTeams);

    if (!sameSpace(next, activeSpace)) setActiveSpace(next);
  }, [route, hashRoute, user, allTeams, activeSpace, setActiveSpace]);

  // The bare "/" URL carries no space; once the workspace resolves, send it to the landing library (the
  // first team, else personal), matching the previous default. This canonicalises "/" to a real path.
  useEffect(() => {
    if (hashRoute || route.kind !== "root" || !user || workspace.loading) return;

    const next: Space = teams[0] ? { kind: "team", teamId: teams[0].teamId } : { kind: "personal" };

    navigate(libraryRoute(next, allTeams), { replace: true });
  }, [route, hashRoute, user, workspace.loading, teams, allTeams, navigate]);

  // Canonicalise routable paths in place (e.g. "/admin" → "/admin/teams", trailing slashes, and an old
  // id link replaceState-ing to its slug link), without a new history entry. Root redirects above;
  // not-found keeps the path it failed to parse.
  useEffect(() => {
    if (hashRoute || route.kind === "root" || route.kind === "notFound") return;

    const canonical = canonicalRoute(route, allTeams, notes.notes);

    if (buildPath(canonical) !== window.location.pathname) navigate(canonical, { replace: true });
  }, [route, hashRoute, navigate, allTeams, notes.notes]);

  // Resolve a board URL the active space does not hold: confirm it is unreadable (→ not found), or
  // self-heal a stale link to the board's real space. The synchronous resets happen in render above; the
  // async lookup is the only side effect, so its setState lands in the promise callback, not the body.
  useEffect(() => {
    if (hashRoute || !needsBoardLookup || !user || boardsLoading || route.kind !== "board") return;

    const id = route.boardId;
    const edit = route.edit;
    let active = true;

    void fetchBoardById(id).then((res) => {
      if (!active) return;

      if (!res.board) {
        setMissingBoardId(id);

        return;
      }

      // The board may live in several spaces; heal the link to one the viewer can reach — a team whose
      // library holds it, else their personal space.
      const teamGrant = res.grants.find((g) => g.team_id && allTeams.some((t) => t.teamId === g.team_id));
      const real: Space = teamGrant?.team_id ? { kind: "team", teamId: teamGrant.team_id } : { kind: "personal" };

      if (!sameSpace(real, activeSpace)) {
        setActiveSpace(real);
        navigate(boardRoute(real, allTeams, id, edit), { replace: true });
      }
    });

    return () => {
      active = false;
    };
  }, [hashRoute, needsBoardLookup, user, boardsLoading, route, activeSpace, allTeams, setActiveSpace, navigate]);

  // Offer to restore a localStorage draft backup when an edit URL opens. A backup whose content differs
  // from the saved board — or one for a board no list holds, i.e. a never-committed draft after a reload
  // — is work a crash or reload would otherwise have lost: restoring seeds the editor from it, declining
  // discards it. Checked once per edit entry, so the editor's own backup writes never re-prompt mid-session.
  const backupChecked = useRef<string | null>(null);

  useEffect(() => {
    if (!editing || route.kind !== "board") {
      backupChecked.current = null;

      return;
    }

    if (hashRoute || !user || boardsLoading || !spaceReady || backupChecked.current === route.boardId) return;

    const id = route.boardId;

    backupChecked.current = id;

    const backup = loadDraftBackup(id);

    if (!backup) return;

    const saved = boards.find((b) => b.id === id);

    // A backup whose content matches the saved board is a leftover from a committed session — drop it
    // quietly. Comparing content (not a client-stamped vs server-stamped timestamp) is immune to clock
    // skew, so a lagging device clock can no longer discard genuine unsaved work.
    if (saved && sameBoardContent(backup, saved)) {
      clearDraftBackup(id);

      return;
    }

    void confirm({
      title: "Restore unsaved changes?",
      description: "This board has edits from an earlier session that were never saved.",
      confirmLabel: "Restore",
      cancelLabel: "Discard",
    }).then((restore) => {
      if (restore) {
        setDraft(backup);
        setDraftRevision((r) => r + 1);
      } else {
        clearDraftBackup(id);
      }
    });
  }, [editing, hashRoute, user, boardsLoading, spaceReady, route, boards, confirm]);

  // Done's commit: awaited, so a failure keeps the draft on screen (the editor shows the returned
  // error and retries) and only a verified save drops the draft and navigates to the view.
  const commit = async (updated: Board): Promise<string | null> => {
    const isUpdate = boards.some((b) => b.id === updated.id);
    let error = await (isUpdate ? updateBoard(updated) : addBoard(updated));

    // A stale base means a co-editor committed first. Offer to overwrite their version; declining keeps the
    // draft open so the coach can reopen the board, see the latest, and reconcile by hand.
    if (error === COMMIT_CONFLICT) {
      const overwrite = await confirm({
        title: "This board changed while you were editing",
        description: "Someone else saved changes since you opened it. Overwrite their version with yours?",
        confirmLabel: "Overwrite",
        cancelLabel: "Keep editing",
        danger: true,
      });

      if (!overwrite) return "Reopen the board to see the latest changes, then edit again.";

      error = await updateBoard(updated, { overwrite: true });
    }

    if (error !== null) return error;

    // A board created from a note page joins that note's document now, after its first commit
    // succeeded. A failed link keeps the editor open and Done retries (the board save is idempotent).
    const note = draftNoteId !== null ? notes.notes.find((t) => t.id === draftNoteId) : undefined;

    if (note) {
      const linkError = await notes.updateNote(note.id, {
        blocks: appendBoardToBlocks(note.blocks, updated.id),
      });

      if (linkError !== null) return linkError;
    }

    setDraftNoteId(null);
    clearDraftBackup(updated.id);
    setDraft(null);
    navigate(boardRoute(activeSpace, allTeams, updated.id, false));

    return null;
  };

  const remove = async (id: string) => {
    const ok = await confirm({
      title: "Delete this board?",
      description: "It is hidden from the library but recoverable by an admin for 3 months, then permanently removed.",
      confirmLabel: "Delete",
      danger: true,
    });

    if (!ok) return;

    deleteBoard(id);
    clearDraftBackup(id);
    setDraft(null);
    navigate(homeRoute());
  };

  // Restore a past revision by committing its content as a new revision (append-only history). Overwrite
  // re-bases onto the current revision, so a restore lands even if the board moved on since it was opened.
  const restoreBoardRevision = async (snapshot: Board) => {
    const error = await updateBoard(snapshot, { overwrite: true });

    if (error !== null && error !== COMMIT_CONFLICT) {
      void confirm({ title: "Couldn’t restore", description: error, confirmLabel: "OK" });

      return;
    }

    setViewingHistory(false);
  };

  const restoreNoteRevision = async (snapshot: Note) => {
    const error = await notes.updateNote(snapshot.id, { title: snapshot.title, blocks: snapshot.blocks });

    if (error !== null) {
      void confirm({ title: "Couldn’t restore", description: error, confirmLabel: "OK" });

      return;
    }

    setViewingHistory(false);
  };

  const startEdit = (board: Board) => {
    setDraft(board);
    setDraftNoteId(null);
    navigate(boardRoute(activeSpace, allTeams, board.id, true));
  };

  // A board created from a note page commits into that note's document; from the library it starts unlinked.
  const newBoard = () => {
    if (!user) return;

    const board = { ...createBoard(Date.now()), createdBy: user.id };

    setDraft(board);
    setDraftNoteId(route.kind === "note" ? findNoteId(notes.notes, route.noteSlug) : null);
    navigate(boardRoute(activeSpace, allTeams, board.id, true));
  };

  const cancelEdit = () => {
    const id = draft?.id;

    if (id) clearDraftBackup(id);
    setDraft(null);
    setDraftNoteId(null);
    navigate(id && boards.some((b) => b.id === id) ? boardRoute(activeSpace, allTeams, id, false) : homeRoute());
  };

  const switchSpace = (next: Space) => navigate(libraryRoute(next, allTeams));

  // Create a team (any account) and open it. Navigate by id; the canonicalisation effect rewrites the URL
  // to the team's slug once the workspace list carries it, matching how a new note is opened.
  const createTeamAndOpen = async (name: string): Promise<string | null> => {
    const id = await workspace.createTeam(name);

    if (id) {
      setNavOpen(false);
      navigate(libraryRoute({ kind: "team", teamId: id }, allTeams));
    }

    return id;
  };

  const selectNote = (next: Selection) => {
    if (next.kind === "all") {
      navigate(homeRoute());

      return;
    }

    const note = notes.notes.find((t) => t.id === next.id);

    if (note) navigate(noteRoute(activeSpace, allTeams, note));
  };

  const deleteOwnAccount = async () => {
    const ok = await confirm({
      title: "Delete your account?",
      description:
        "Your personal content is archived for 3 months; team content you authored stays with the team. This cannot be undone.",
      confirmLabel: "Delete account",
      danger: true,
    });

    if (!ok) return;

    const { error } = await deleteAccount();

    if (error) {
      await confirm({ title: "Could not delete your account", description: error, confirmLabel: "OK" });

      return;
    }

    await signOut();
  };

  const createNote = (parentId: string | null) => {
    const id = notes.addNote(parentId);

    // Navigate by id (addNote only returns the id); the canonicalisation effect rewrites it to the slug.
    navigate({ kind: "note", space: routeSpaceForSpace(activeSpace, allTeams), noteSlug: id });
  };

  const removeNote = async (id: string) => {
    const ok = await confirm({
      title: "Delete this note and its subnotes?",
      description: "Boards they reference stay in the library.",
      confirmLabel: "Delete",
      danger: true,
    });

    if (!ok) return;

    const removed = subtreeIds(notes.notes, id);

    notes.removeNote(id);
    if (editingNoteId && removed.includes(editingNoteId)) setEditingNoteId(null);
    if (selection.kind === "note" && removed.includes(selection.id)) navigate(homeRoute());
  };

  const tagSuggestions = useMemo(() => allTags(boards), [boards]);

  const loader = (
    <div className={cx(BG, "items-center justify-center gap-6")}>
      <BrandLockup size={30} />
      <p className={MUTED}>Loading…</p>
    </div>
  );

  // A share link is the one URL-addressable surface, openable with or without an account, so it wins
  // over the loading gate and the login screen.
  if (shareToken) return <ShareView key={shareToken} token={shareToken} />;
  if (gameShareToken) return <GameShareView key={gameShareToken} token={gameShareToken} />;

  // The Terms & Privacy page is public: it wins over the loading gate and login so a newcomer can read
  // it (the signup screens open it in a new tab) before they have an account.
  if (route.kind === "terms") return <LegalView onClose={() => navigate({ kind: "root" })} />;

  // The "Try it" sandbox needs no account and never touches Supabase, so it owns the screen like a share
  // link, ahead of the auth gate. Exiting clears the hash and returns to the landing page.
  if (tryOpen) return <Sandbox theme={theme} onSetTheme={setThemePreference} onExit={closeTry} />;

  if (loading) return loader;

  // Signed out (in another tab, or the session lapsed) with a set open: the tracker stays where it was, in a
  // shell without the workspace's sidebar, and keeps recording into this browser until a sign-in. The tree
  // mirrors the signed-in shell's (AppShell first, then its main's two children), so the set page is not
  // remounted and keeps its undo history, its entry in progress, and its video.
  if (!user && setPage)
    return (
      <TooltipProvider>
        <AppShell
          mode="drawer"
          bare={trackerFocus}
          fill={trackerPanes}
          topBar={<TopBar crumbs={crumbs} onNavigate={() => undefined} account={null} />}
        >
          {false}
          {setPage}
        </AppShell>
        {dialog}
      </TooltipProvider>
    );

  // A logged-out visitor always sees the landing page, at the root, a deep link, or an invite link: its
  // header offers Sign in and Sign up, and an invite link raises an Accept banner. Both open one shared
  // auth surface. A signed-in visitor's invite link instead floats that surface over the app (below).
  if (!user) return <LandingPage theme={theme} onSetTheme={setThemePreference} inviteToken={inviteToken} />;

  // A grant link binds its grant to the signed-in caller, so it sits behind the gate above: once signed
  // in, it owns the screen to preview and claim the share before the app loads.
  if (grantToken) return <GrantAccept key={grantToken} token={grantToken} />;

  // A recovery link signs the user in and fires PASSWORD_RECOVERY; collect a new password before the app,
  // ahead of the invite and name gates below.
  if (recovering) return <ResetPassword email={user.email ?? ""} onDone={clearRecovery} />;

  // An invite email signs its recipient in as a freshly created, passwordless account. Collect a password
  // before the app, so the account is usable for ordinary sign-in afterwards.
  if (isInviteLanding && !passwordReady)
    return <SetPassword email={user.email ?? ""} onDone={() => setPasswordReady(true)} />;

  // An open set carries on through a workspace that cannot load (offline): its saving retries on its own.
  if (workspace.error && !setPage) {
    return (
      <div className={cx(BG, "items-center justify-center px-6 text-center")}>
        <p className={MUTED}>Couldn’t load your workspace: {workspace.error}</p>
      </div>
    );
  }

  // Once the workspace resolves, a user with no display name set must choose one before reaching the
  // app. This wins over the content-loading gate, so the prompt shows without waiting on boards/notes.
  // An open set waits for it: a profile that failed to load offline must not tear the tracker down.
  if (!setPage && !workspace.loading && workspace.displayName === null)
    return <NameSetup onSave={workspace.setDisplayName} />;

  // Block on the first load only. A later team switch keeps the prior content on screen until the new
  // data arrives, so switching teams (or working in a dialog mid-load) never blanks the whole app.
  // An open set is exempt: signing back in reloads the workspace, and the tracker must not be torn down for it.
  if (
    !setPage &&
    (workspace.loading || (boardsLoading && boards.length === 0) || (notes.loading && notes.notes.length === 0))
  )
    return loader;

  const printNotFound = (
    <div className={cx(BG, "px-[clamp(1.1rem,4vw,2.75rem)] py-10")}>
      <NotFound onHome={() => navigate(homeRoute())} />
    </div>
  );

  // The print routes render their handout chrome-free, outside the shell. The space-sync effect above
  // aligns the active space to the URL, so the document just reads the loaded lists; a board id or
  // note slug the space does not hold is treated as not found once the space has settled.
  if (route.kind === "printBoard") {
    const board = boards.find((b) => b.id === route.boardId);

    if (!board) return !spaceReady || boardsLoading ? loader : printNotFound;

    return (
      <PrintView
        title={board.title || "Untitled board"}
        onBack={() => navigate(boardRoute(activeSpace, allTeams, board.id, false))}
      >
        <BoardPrint board={board} />
      </PrintView>
    );
  }

  if (route.kind === "printNote") {
    const noteId = findNoteId(notes.notes, route.noteSlug);
    const note = notes.notes.find((t) => t.id === noteId);

    if (!note) return !spaceReady || notes.loading ? loader : printNotFound;

    return (
      <PrintView title={note.title} onBack={() => navigate(noteRoute(activeSpace, allTeams, note))}>
        <NotePrint note={note} boards={boards} />
      </PrintView>
    );
  }

  if (route.kind === "printGame") {
    const game = games.games.find((g) => g.id === route.gameId);

    if (!game) return !spaceReady || games.loading ? loader : printNotFound;

    return (
      <GamePrint
        game={game}
        teamName={gamesTeamName}
        roster={roster.players}
        onBack={() => navigate(gameRoute(game.teamId, allTeams, game.id))}
      />
    );
  }

  const selectedNote = selection.kind === "note" ? notes.notes.find((t) => t.id === selection.id) : undefined;

  // The teams whose library the viewer may write to, as copy/move targets: an admin reaches every team;
  // anyone else the teams they coach, including the showcase space for its curators.
  const targetTeams = workspace.isAdmin
    ? allTeams
    : [...teams.filter((t) => t.role === "coach"), ...(showcase?.role === "coach" ? [showcase] : [])];

  // The Invite entry shows for anyone who can mint a useful link: an admin, an account with quota left,
  // or a coach of any team (who can at least add existing users to it).
  const canInvite = workspace.isAdmin || targetTeams.length > 0 || (workspace.inviteAvailable ?? 0) > 0;

  // A copy into the active space is a duplicate: it stays in the open list (with its note) under a
  // fresh id and title. The view moves to the copy only after the awaited insert succeeds — navigating
  // sooner would open a board the list does not hold yet — and a failure stays put and reports back to
  // the menu item. addBoard stamps its timestamps.
  const duplicateBoard = async (board: Board): Promise<{ error: string | null }> => {
    const copy: Board = {
      ...board,
      id: crypto.randomUUID(),
      title: `Copy of ${board.title}`,
      createdBy: user.id,
      capability: "owner",
      currentRevisionId: null,
    };

    const error = await addBoard(copy);

    if (error === null) navigate(boardRoute(activeSpace, allTeams, copy.id, false));

    return { error };
  };

  // One copy target per writable space, with the active space acting as the duplicate.
  const copyTargets = (board: Board): CopyTarget[] => [
    personal
      ? { key: "personal", label: "My Boards", kind: "duplicate", onDuplicate: () => duplicateBoard(board) }
      : {
          key: "personal",
          label: "My Boards",
          kind: "copy",
          onCopy: () => copyBoardToSpace(board, user.id, { kind: "personal" }),
        },
    ...targetTeams.map(
      (t): CopyTarget =>
        activeSpace.kind === "team" && activeSpace.teamId === t.teamId
          ? { key: t.teamId, label: t.teamName, kind: "duplicate", onDuplicate: () => duplicateBoard(board) }
          : {
              key: t.teamId,
              label: t.teamName,
              kind: "copy",
              onCopy: () => copyBoardToSpace(board, user.id, { kind: "team", teamId: t.teamId }),
            }
    ),
  ];

  // An import creates everything anew in the active space: notes first (parents before children, the
  // order the parser returns), then boards, each write awaited so a failure reports back to the dialog.
  const importBundle = async (newNotes: Note[], newBoards: Board[]): Promise<string | null> => {
    const noteError = await notes.insertNotes(newNotes);

    if (noteError !== null) return noteError;

    for (const board of newBoards) {
      const boardError = await addBoard({ ...board, createdBy: user.id });

      if (boardError !== null) return boardError;
    }

    return null;
  };

  // The space's JSON export (and, for its curators, import) on the All Boards page bar, and the
  // note's subtree export on its page bar. Export needs no edit rights, matching viewing.
  const spaceName = personal
    ? "My boards"
    : (allTeams.find((t) => activeSpace.kind === "team" && t.teamId === activeSpace.teamId)?.teamName ?? "Team");

  const newGame = async () => {
    if (!gamesTeamId) return;

    const { id, error } = await games.createGame({
      name: "New game",
      date: new Date().toLocaleDateString("en-CA"),
      opponent: "",
      venue: "home",
      notes: "",
      squad: roster.players.filter((p) => !p.archived).map((p) => p.id),
      overrides: {},
      overviewShift: 0,
      rotations: [],
    });

    if (id) navigate(gameRoute(gamesTeamId, allTeams, id));
    else void confirm({ title: "Couldn’t create the game", description: error ?? undefined, confirmLabel: "OK" });
  };

  // A new set is saved straight away, so it is listed; its stats are recorded from its row, or its score typed in.
  // It follows the game's last set: the same lineup and video, numbered after every set the game has.
  const addNextSet = async (game: Game) => {
    const recorded = gameSets.sets.filter((s) => s.gameId === game.id);
    const setNumber = nextSetNumber(game.id);
    const last = recorded.at(-1);
    let previous = last ? readBackup(localStorage, last.id)?.data : undefined;

    if (last && !previous) {
      const stored = await loadSetData(game.id);

      if (stored.error)
        return void confirm({ title: "Couldn’t add the set", description: stored.error, confirmLabel: "OK" });

      previous = stored.sets.find((s) => s.id === last.id)?.data;
    }

    const error = await addSet(game.id, newSetData(game, gamesTeamName, roster.players, setNumber, previous ?? null));

    if (error) void confirm({ title: "Couldn’t add the set", description: error, confirmLabel: "OK" });
    else gameSets.reload();
  };

  const removeSet = async (set: SetSummary) => {
    const { confirmed, option: keepCopy } = await confirmWith({
      title: `Delete set ${set.setNumber}?`,
      description: "All its stats are deleted for good.",
      option: "Download a copy first",
      confirmLabel: "Delete",
      danger: true,
    });

    if (!confirmed) return;

    const stored = await loadSetData(set.gameId);
    const data = readBackup(localStorage, set.id)?.data ?? stored.sets.find((s) => s.id === set.id)?.data;
    const { error } = data ? await deleteSet(set.id) : { error: stored.error ?? "The set is already gone." };

    const game = games.games.find((g) => g.id === set.gameId);

    if (data && !error && keepCopy)
      downloadSet(game ? withGameMeta(data, game, gamesTeamName) : data, set.id, "deleted");

    if (error) {
      void confirm({ title: "Couldn’t delete the set", description: error, confirmLabel: "OK" });

      return;
    }

    writeBackup(localStorage, set.id, null);
    gameSets.reload();
  };

  const openGameStats = (picked: readonly Game[], view: StatsView = "stats") => {
    if (gamesTeamId)
      navigate(
        statsRoute(
          gamesTeamId,
          allTeams,
          view,
          picked.map((g) => g.id)
        )
      );
  };

  const removeGame = async (id: string) => {
    const count = gameSets.sets.filter((s) => s.gameId === id).length;
    const { confirmed, option: keepCopy } = await confirmWith({
      title: count
        ? `Delete this game and its ${count} recorded ${count === 1 ? "set" : "sets"}?`
        : "Delete this game?",
      description: count
        ? "Its squad, rotations, sets, and their stats are deleted for good."
        : "Its squad and rotations are deleted for good.",
      option: count ? `Download ${count === 1 ? "a copy of the set" : "copies of the sets"} first` : undefined,
      confirmLabel: "Delete",
      danger: true,
    });

    if (!confirmed || !gamesTeamId) return;

    // The sets go with the game, so each is loaded before the delete and downloaded once it went through.
    const stored = count ? await loadSetData(id) : { sets: [], error: null };
    const { error } = stored.error ? stored : await games.deleteGame(id);

    if (error) return void confirm({ title: "Couldn’t delete the game", description: error, confirmLabel: "OK" });

    const game = games.games.find((g) => g.id === id);

    if (keepCopy)
      for (const set of stored.sets)
        downloadSet(game ? withGameMeta(set.data, game, gamesTeamName) : set.data, set.id, "deleted");
    navigate(gamesRoute(gamesTeamId, allTeams));
  };

  let content: JSX.Element;

  if (DraftPreview && draftPreviewOpen) {
    content = (
      <Suspense fallback={<p className={MUTED}>Loading…</p>}>
        <DraftPreview notes={notes.notes} canEdit={canEdit} onImport={importBundle} />
      </Suspense>
    );
  } else if (showEditor && draft) {
    content = (
      <BoardEditor
        key={`${draft.id}:${draftRevision}`}
        board={draft}
        onDone={commit}
        onCancel={cancelEdit}
        tagSuggestions={tagSuggestions}
      />
    );
  } else if (route.kind === "board") {
    if (openBoard && viewingHistory) {
      content = (
        <BoardHistory
          board={openBoard}
          onBack={() => setViewingHistory(false)}
          onRestore={canEditBoard(openBoard) ? restoreBoardRevision : undefined}
        />
      );
    } else if (openBoard) {
      // The board's actions sit on its title row, like every other surface's content header: an overflow
      // menu for the occasional actions (an owner's access manager, Copy to every writable space with the
      // active one duplicating, then Copy JSON), and Edit as the view's one primary action. RLS has the
      // final say on every write.
      content = (
        <BoardView
          board={openBoard}
          onBack={() => navigate(homeRoute())}
          meta={
            <AppearsIn
              boardId={openBoard.id}
              notes={notes.notes}
              onOpenNote={(id) => selectNote({ kind: "note", id })}
              onAddToNote={
                canEdit
                  ? (noteId) => {
                      const note = notes.notes.find((n) => n.id === noteId);

                      if (!note) return;

                      void notes
                        .updateNote(noteId, { blocks: appendBoardToBlocks(note.blocks, openBoard.id) })
                        .then((error) => {
                          if (error)
                            void confirm({ title: "Couldn’t add to note", description: error, confirmLabel: "OK" });
                        });
                    }
                  : undefined
              }
            />
          }
          actions={
            <>
              <BoardActionsMenu
                board={openBoard}
                onManageAccess={openBoard.capability === "owner" ? () => setManagingAccess(true) : undefined}
                onViewHistory={() => setViewingHistory(true)}
                onPrint={() => navigate(boardPrintRoute(activeSpace, allTeams, openBoard.id))}
                onReplace={canEditBoard(openBoard) ? () => setReplacing(true) : undefined}
                onDelete={canEditBoard(openBoard) ? () => void remove(openBoard.id) : undefined}
              >
                <CopyToMenu targets={copyTargets(openBoard)} />
              </BoardActionsMenu>
              {canEditBoard(openBoard) && (
                <Button variant="primary" onClick={() => startEdit(openBoard)}>
                  Edit
                </Button>
              )}
            </>
          }
        />
      );
    } else if (missingBoardId === route.boardId) {
      content = <NotFound onHome={() => navigate(homeRoute())} />;
    } else {
      content = <p className={MUTED}>Loading…</p>;
    }
  } else if (route.kind === "note" && selectedNote === undefined) {
    // Wait for the active space to align to the route (a cross-space link is still switching spaces)
    // before deciding a note is missing, the same spaceReady gate the board/print branches use — so a
    // valid cross-space note link no longer paints one NotFound frame mid-switch.
    content =
      !spaceReady || notes.loading ? (
        <p className={MUTED}>Loading…</p>
      ) : (
        <NotFound onHome={() => navigate(homeRoute())} />
      );
  } else if (selectedNote && editingNoteId === selectedNote.id) {
    content = (
      <NoteEditor
        note={selectedNote}
        boards={boards}
        onCancel={() => setEditingNoteId(null)}
        onDone={async (patch) => {
          const error = await notes.updateNote(selectedNote.id, { title: patch.title, blocks: patch.blocks });

          if (error !== null) return error;

          setEditingNoteId(null);
          // The first rename away from "New note" re-mints the slug, so the URL's old handle would go
          // stale; re-point it at the id and let the canonicalisation effect rewrite it to the new slug.
          navigate(
            { kind: "note", space: routeSpaceForSpace(activeSpace, allTeams), noteSlug: selectedNote.id },
            { replace: true }
          );

          return null;
        }}
      />
    );
  } else if (selectedNote && viewingHistory) {
    content = (
      <NoteHistory
        note={selectedNote}
        boards={boards}
        onBack={() => setViewingHistory(false)}
        onOpenBoard={(id) => navigate(boardRoute(activeSpace, allTeams, id, false))}
        onRestore={canEditNote(selectedNote) ? restoreNoteRevision : undefined}
      />
    );
  } else if (selectedNote) {
    content = (
      <NoteView
        note={selectedNote}
        notes={notes.notes}
        boards={boards}
        onOpenBoard={(id) => navigate(boardRoute(activeSpace, allTeams, id, false))}
        onSelectNote={(id) => selectNote({ kind: "note", id })}
        onEdit={() => setEditingNoteId(selectedNote.id)}
        onAddSubnote={() => createNote(selectedNote.id)}
        onNewBoard={newBoard}
        canEdit={canEditNote(selectedNote)}
        menu={
          <NoteActionsMenu
            isOwner={selectedNote.capability === "owner"}
            bundle={() => {
              // The note export carries the whole subtree and every board any note in it references.
              const subtree = subtreeIds(notes.notes, selectedNote.id);
              const inSubtree = notes.notes.filter((t) => subtree.includes(t.id));
              const referenced = new Set(
                inSubtree.flatMap((n) => n.blocks.flatMap((b) => (b.kind === "boards" ? b.boardIds : [])))
              );

              return toBundle(
                boards.filter((b) => referenced.has(b.id)),
                inSubtree
              );
            }}
            filename={bundleFilename(selectedNote.title)}
            onManageAccess={() => setManagingNoteAccess(true)}
            onViewHistory={() => setViewingHistory(true)}
            onPrint={() => navigate(notePrintRoute(activeSpace, allTeams, selectedNote))}
            onDelete={() => void removeNote(selectedNote.id)}
          />
        }
      />
    );
  } else if (route.kind === "library" || route.kind === "note") {
    content = (
      <Library
        boards={boards}
        onOpen={(id) => navigate(boardRoute(activeSpace, allTeams, id, false))}
        onNew={newBoard}
        canEdit={canEdit}
        menu={
          <ExportMenu
            label="Library actions"
            bundle={() => toBundle(boards, notes.notes)}
            filename={bundleFilename(spaceName)}
          >
            {activeSpace.kind === "team" && canEdit && (
              <MenuItem className="gap-2" onClick={() => navigate(teamRoute(activeSpace.teamId, allTeams))}>
                <Settings size={15} aria-hidden="true" />
                Manage team…
              </MenuItem>
            )}
            {canEdit && <MenuItem onClick={() => setImporting(true)}>Import JSON…</MenuItem>}
            {import.meta.env.DEV && (
              <MenuItem onClick={() => (window.location.hash = "#/preview")}>Draft preview…</MenuItem>
            )}
          </ExportMenu>
        }
      />
    );
  } else if (route.kind === "games") {
    content = gamesTeamId ? (
      <GamesPage
        teamName={gamesTeamName}
        games={games.games}
        loading={games.loading}
        canEdit={canEdit}
        sets={gameSets.sets}
        onOpen={(id) => navigate(gameRoute(gamesTeamId, allTeams, id))}
        onOpenSet={(gameId, setId) => navigate(setRoute(gamesTeamId, allTeams, gameId, setId))}
        onNew={() => void newGame()}
        onOpenRoster={() => navigate(teamRoute(gamesTeamId, allTeams))}
        onImport={() => setImportingSets({})}
        onStats={(picked) => openGameStats(picked)}
      />
    ) : (
      <NotFound onHome={() => navigate(homeRoute())} />
    );
  } else if (route.kind === "game" || (route.kind === "stats" && route.gameIds.length === 1)) {
    // One game's stats are its page's stats tab.
    const gameId = route.kind === "game" ? route.gameId : route.gameIds[0];
    const game = games.games.find((g) => g.id === gameId);

    content =
      game && gamesTeamId ? (
        <GamePage
          key={game.id}
          game={game}
          teamName={gamesTeamName}
          roster={roster.players}
          canEdit={canEdit}
          onSave={setLinks.saveGame}
          onRenameInSets={setLinks.renameInSets}
          onAddPlayers={roster.addPlayers}
          onDelete={() => void removeGame(game.id)}
          onPrint={() => navigate(printGameRoute(gamesTeamId, allTeams, game.id))}
          sets={gameSets.sets.filter((s) => s.gameId === game.id)}
          localSets={localSets(game.id)}
          setsLoading={gameSets.loading}
          setsError={gameSets.error}
          onReloadSets={gameSets.reload}
          onOpenSet={(id) => navigate(setRoute(gamesTeamId, allTeams, game.id, id))}
          onNewSet={addNextSet}
          onDeleteSet={(set) => void removeSet(set)}
          onImportSets={() => setImportingSets({ intoGameId: game.id })}
          onScoreSet={async (set, score) => {
            const error = await saveSetScore(set.id, score);

            if (!error) gameSets.reload();

            return error;
          }}
          tab={route.kind === "game" ? route.tab : route.view}
          fill={trackerPanes}
          focus={trackerFocus}
          onFocus={setTrackerFocus}
          onTab={(tab) =>
            navigate(
              tab === "overview" || tab === "rotations"
                ? gameRoute(gamesTeamId, allTeams, game.id, tab)
                : statsRoute(gamesTeamId, allTeams, tab, [game.id]),
              { replace: true }
            )
          }
        />
      ) : !spaceReady || games.loading || roster.loading ? (
        <p className={MUTED}>Loading…</p>
      ) : (
        <NotFound onHome={() => navigate(homeRoute())} />
      );
  } else if (route.kind === "set") {
    content =
      setPage ??
      (!spaceReady || games.loading ? (
        <p className={MUTED}>Loading…</p>
      ) : routeGame ? (
        <p className={MUTED}>Only the team’s coaches record sets. Open the game for its stats.</p>
      ) : (
        <NotFound onHome={() => navigate(homeRoute())} />
      ));
  } else if (route.kind === "stats") {
    const onTab = (view: StatsTab) =>
      gamesTeamId && navigate(statsRoute(gamesTeamId, allTeams, view, route.gameIds), { replace: true });

    content = !gamesTeamId ? (
      <NotFound onHome={() => navigate(homeRoute())} />
    ) : games.loading ? (
      <p className={MUTED}>Loading…</p>
    ) : (
      <Suspense fallback={<p className={MUTED}>Loading…</p>}>
        <GameStats
          key={route.gameIds.join(",")}
          gameIds={route.gameIds}
          games={games.games}
          teamName={gamesTeamName}
          roster={roster.players}
          tab={route.view}
          onTab={onTab}
          fill={trackerPanes}
          focus={trackerFocus}
          onFocus={setTrackerFocus}
        />
      </Suspense>
    );
  } else if (route.kind === "settings") {
    content = (
      <SettingsPage
        email={user.email ?? ""}
        displayName={workspace.displayName ?? ""}
        onSave={workspace.setDisplayName}
        onDeleteAccount={() => void deleteOwnAccount()}
      />
    );
  } else if (route.kind === "guide") {
    content = (
      <Suspense fallback={<p className={MUTED}>Loading…</p>}>
        <GuidePage topicId={route.topic} onOpen={(topic) => navigate({ kind: "guide", topic })} />
      </Suspense>
    );
  } else if (route.kind === "team") {
    // The team in the URL is one the user can reach (else it resolves to nothing → not found). Management
    // is coach-facing: a coach of that team or an admin curates it, anyone else reads the roster only. An
    // admin moves on and off the roster freely: join with a chosen role, or leave (their reach stays).
    const teamId = findTeamId(allTeams, route.teamSlug);
    const team = allTeams.find((t) => t.teamId === teamId);
    // The caller's membership role. A showcase membership lives only on `showcase.role` (the workspace
    // keeps it out of `teams`), so a curator manages the Inspiration team like any coach.
    const memberRole =
      teams.find((t) => t.teamId === teamId)?.role ?? (showcase?.teamId === teamId ? showcase.role : null);

    content =
      teamId && team ? (
        <TeamPage
          teamId={teamId}
          teamName={team.teamName}
          canManage={workspace.isAdmin || memberRole === "coach"}
          isAdmin={workspace.isAdmin}
          currentUserId={user.id}
          onJoin={workspace.isAdmin && memberRole === null ? (role) => workspace.joinTeam(teamId, role) : undefined}
          onLeave={workspace.isAdmin && memberRole !== null ? () => workspace.leaveTeam(teamId) : undefined}
        />
      ) : (
        <NotFound onHome={() => navigate(homeRoute())} />
      );
  } else if (route.kind === "admin") {
    content = workspace.isAdmin ? (
      <AdminPage
        sub={route.sub}
        onNavigateSub={(sub) => navigate({ kind: "admin", sub })}
        onCreateTeam={workspace.createTeam}
        currentUserId={user.id}
      />
    ) : (
      <NotFound onHome={() => navigate(homeRoute())} />
    );
  } else if (route.kind === "root") {
    content = <p className={MUTED}>Loading…</p>;
  } else {
    content = <NotFound onHome={() => navigate(homeRoute())} />;
  }

  // Wraps a navigation pick so it also closes the overlay; a no-op while the static column shows.
  const closing = <A extends unknown[]>(fn: (...args: A) => void) => {
    return (...args: A) => {
      setNavOpen(false);
      fn(...args);
    };
  };

  const sidebar = (
    <Sidebar
      activeSpace={activeSpace}
      teams={teams}
      otherTeams={otherTeams}
      showcase={showcase}
      onSwitchSpace={closing(switchSpace)}
      canManageActiveTeam={!personal && canEdit}
      onManageTeam={closing((teamId: string) => navigate(teamRoute(teamId, allTeams)))}
      onCreateTeam={createTeamAndOpen}
      notes={notes.notes}
      selection={selection}
      onSelectNote={closing(selectNote)}
      onNewNote={closing(() => createNote(null))}
      onReorderNote={notes.reorderNote}
      onNestNote={notes.reparentNote}
      canEdit={canEdit}
      onOpenGames={
        activeSpace.kind === "team" ? closing(() => navigate(gamesRoute(activeSpace.teamId, allTeams))) : undefined
      }
      gamesActive={route.kind === "games" || route.kind === "game"}
      guideActive={route.kind === "guide"}
      onOpenGuide={closing(() => navigate({ kind: "guide", topic: null }))}
      isAdmin={workspace.isAdmin}
      adminActive={route.kind === "admin"}
      onOpenAdmin={closing(() => navigate({ kind: "admin", sub: "teams" }))}
    />
  );

  const topBar = (
    <TopBar
      crumbs={crumbs}
      onNavigate={navigate}
      onOpenNav={sidebarMode === "drawer" ? () => setNavOpen(true) : undefined}
      ask={<AskButton open={assistantOpen} onToggle={() => setAssistantOpen((open) => !open)} />}
      account={
        <AvatarMenu
          displayName={workspace.displayName ?? ""}
          email={user.email ?? ""}
          themePreference={themePreference}
          onSetTheme={setThemePreference}
          onAccountSettings={() => navigate({ kind: "settings" })}
          canInvite={canInvite}
          onInvite={() => setInviteOpen(true)}
          onGuide={() => navigate({ kind: "guide", topic: null })}
          onReport={() => setFeedbackOpen(true)}
          onLegal={() => navigate({ kind: "terms" })}
          onSignOut={() => void signOut()}
        />
      }
    />
  );

  return (
    <TooltipProvider>
      <AppShell
        mode={sidebarMode}
        sidebar={
          sidebarMode === "full" ? (
            sidebar
          ) : sidebarMode === "rail" ? (
            <SidebarRail
              activeSpace={activeSpace}
              teams={teams}
              otherTeams={otherTeams}
              showcase={showcase}
              onSwitchSpace={switchSpace}
              expanded={navOpen}
              onExpand={() => setNavOpen(true)}
              guideActive={route.kind === "guide"}
              onOpenGuide={() => navigate({ kind: "guide", topic: null })}
              isAdmin={workspace.isAdmin}
              adminActive={route.kind === "admin"}
              onOpenAdmin={() => navigate({ kind: "admin", sub: "teams" })}
            />
          ) : undefined
        }
        topBar={topBar}
        bare={trackerFocus && (setPage !== null || highlightsPanes)}
        fill={(trackerPanes && setPage !== null) || highlightsPanes}
      >
        {(boardsError || notes.error) && (
          <p className={cx("mb-3", PAGE_WIDTH, "text-sm text-danger")}>{boardsError ?? notes.error}</p>
        )}
        {content}
      </AppShell>
      {sidebarMode !== "full" && (
        <SidePanel open={navOpen} onOpenChange={setNavOpen} label="Navigation">
          {sidebar}
        </SidePanel>
      )}
      {dialog}
      {importingSets && gamesTeamId && (
        <ImportSetsDialog
          teamName={gamesTeamName}
          games={games.games}
          sets={gameSets.sets}
          roster={roster.players}
          intoGameId={importingSets.intoGameId}
          createGame={async (fields) => {
            const game = { ...fields, notes: "", overrides: {}, overviewShift: 0, rotations: [] };
            const { id, error } = await games.createGame(game);

            return { game: id ? { ...game, id, teamId: gamesTeamId } : null, error };
          }}
          saveGame={setLinks.saveGame}
          addPlayers={roster.addPlayers}
          createSet={async (gameId, data, id) => {
            const outcome = await importSet(gameId, data, id);

            return {
              error:
                outcome.kind === "saved"
                  ? null
                  : outcome.kind === "refused" || outcome.kind === "offline"
                    ? outcome.message
                    : `Not saved (${outcome.kind})`,
            };
          }}
          onClose={(imported) => {
            setImportingSets(null);
            if (imported) gameSets.reload();
          }}
        />
      )}
      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        teams={targetTeams}
        isAdmin={workspace.isAdmin}
        currentUserId={user.id}
      />
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
      <AssistantPanel
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        assistant={assistant}
        context={pageContext({
          route,
          crumbs,
          editing: draft !== null,
          personal,
          showcase: activeSpace.kind === "team" && showcase?.teamId === activeSpace.teamId,
          role: workspace.activeRole,
          isAdmin: workspace.isAdmin,
        })}
        crumbs={crumbs}
        suggestions={suggestions(route, draft !== null)}
      />
      {canEdit && (
        <ImportDialog open={importing} onOpenChange={setImporting} notes={notes.notes} onImport={importBundle} />
      )}
      {openBoard && canEditBoard(openBoard) && (
        <ReplaceBoardDialog open={replacing} onOpenChange={setReplacing} board={openBoard} onReplace={updateBoard} />
      )}
      {openBoard && (
        <AccessManager
          open={managingAccess}
          onOpenChange={setManagingAccess}
          board={openBoard}
          coachedTeams={targetTeams}
          memberTeams={teams}
          teamName={(teamId) => allTeams.find((t) => t.teamId === teamId)?.teamName ?? "a team"}
          currentUserId={user.id}
        />
      )}
      {selectedNote && (
        <NoteAccessManager
          open={managingNoteAccess}
          onOpenChange={setManagingNoteAccess}
          note={selectedNote}
          notes={notes.notes}
          coachedTeams={targetTeams}
          memberTeams={teams}
          teamName={(teamId) => allTeams.find((t) => t.teamId === teamId)?.teamName ?? "a team"}
          currentUserId={user.id}
        />
      )}
      {/* A signed-in invite link floats the shared surface over the app: Accept claims in one click,
          Decline (or dismissing) clears the token and leaves the app untouched. Mounted only while a
          token is present, so clearing it removes the overlay rather than flipping its body. */}
      {inviteToken && (
        <AuthModal
          open
          onOpenChange={() => clearInvite()}
          initialSide="signin"
          inviteToken={inviteToken}
          state={inviteState}
          onTry={openTry}
        />
      )}
    </TooltipProvider>
  );
}
