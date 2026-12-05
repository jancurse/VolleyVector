import type { JSX } from "react";

import { guideLink } from "../guide/guideHref";
import type { ThemePreference } from "../theme/useTheme";
import { Menu, MenuItem, MenuLinkItem, MenuSeparator } from "../ui/Menu";
import { ThemePicker } from "../ui/ThemePicker";
import { initials } from "../ui/initials";
import { cx } from "../ui/styles";

// The single top-right account control: an initials avatar opening a menu with account settings, the
// invite action, the theme picker, the guide, and sign out, so nothing else needs to live in the top bar. Deleting
// the account lives on the Account settings page, not here.
type AvatarMenuProps = {
  displayName: string;
  email: string;
  themePreference: ThemePreference;
  onSetTheme: (preference: ThemePreference) => void;
  onAccountSettings: () => void;
  /** Whether the Invite item shows: an admin, an account with quota, or a coach of any team. */
  canInvite: boolean;
  onInvite: () => void;
  onGuide: () => void;
  onReport: () => void;
  onLegal: () => void;
  onSignOut: () => void;
};

const AVATAR = cx(
  "grid size-9 flex-none cursor-pointer place-items-center rounded-full border border-border bg-accent-weak",
  "font-mono text-sm font-semibold text-accent transition-[background-color,transform] duration-150 ease-settle",
  "hover:bg-control-hover active:scale-[0.94]"
);

const HEADER = "flex flex-col gap-0.5 px-2 pt-1.5 pb-2";

export function AvatarMenu({
  displayName,
  email,
  themePreference,
  onSetTheme,
  onAccountSettings,
  canInvite,
  onInvite,
  onGuide,
  onReport,
  onLegal,
  onSignOut,
}: AvatarMenuProps): JSX.Element {
  return (
    <Menu
      tooltip="Account"
      align="end"
      trigger={
        <button type="button" aria-label="Account menu" className={AVATAR}>
          {initials(displayName)}
        </button>
      }
    >
      <div className={HEADER}>
        <p className="truncate font-ui text-base font-semibold text-text">{displayName || "Your account"}</p>
        <p className="truncate font-ui text-xs text-text-dim">{email}</p>
      </div>
      <MenuSeparator />
      <MenuItem onClick={onAccountSettings}>Account settings</MenuItem>
      {canInvite && <MenuItem onClick={onInvite}>Invite…</MenuItem>}
      <MenuSeparator />
      <div className="flex items-center justify-between gap-4 px-2 py-1.5">
        <span className="font-ui text-sm font-medium text-text-dim">Theme</span>
        <ThemePicker preference={themePreference} onChange={onSetTheme} />
      </div>
      <MenuSeparator />
      <MenuLinkItem {...guideLink(null, onGuide)}>Guide</MenuLinkItem>
      <MenuItem onClick={onReport}>Report a problem…</MenuItem>
      <MenuItem onClick={onLegal}>Terms &amp; Privacy</MenuItem>
      <MenuItem onClick={onSignOut}>Sign out</MenuItem>
    </Menu>
  );
}
