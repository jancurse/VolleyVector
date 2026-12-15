import { useState } from "react";
import type { JSX } from "react";

import { POSITIONS } from "../../games/types";
import { Button } from "../../ui/Button";
import { Select } from "../../ui/Select";
import { CALLOUT_WARN } from "../../ui/styles";
import type { AppData, DraftPlayer, SetDraft } from "../types";
import { RELEASE } from "./instructions";

export function PlayerReview({
  draft,
  data,
  url,
  onChange,
  onApply,
  onBack,
}: {
  draft: SetDraft;
  data: AppData;
  url?: string;
  onChange: (draft: SetDraft) => void;
  onApply: (draft: SetDraft) => void;
  onBack: () => void;
}): JSX.Element {
  const info = draft.astra!;
  const players = info.players.map((p) => ({
    ...p,
    match: p.match && data.players.includes(p.match) ? p.match : undefined,
  }));
  const [show, setShow] = useState("");
  const update = (id: string, patch: Partial<DraftPlayer>) =>
    onChange({ ...draft, astra: { ...info, players: players.map((p) => (p.id === id ? { ...p, ...patch } : p)) } });
  const version = info.release;
  const status = !version
    ? "unknown"
    : version === RELEASE
      ? "current"
      : version.localeCompare(RELEASE, "en", { numeric: true }) < 0
        ? "older"
        : "newer";

  return (
    <>
      <p className="m-0 text-sm">
        {draft.rallies.length} rallies · {draft.contacts.length} pending contacts ·{" "}
        {info.variant ?? "Unknown instructions"} {version}
        {info.revision && " revision " + info.revision}
      </p>
      {status !== "current" && (
        <p className={CALLOUT_WARN}>
          These instructions are {status}. The current release is {RELEASE}. You can continue or go back for current
          instructions without losing this draft.
        </p>
      )}
      <p className="m-0 text-sm text-text-dim">
        Match each player once. Roles and starting slots stay in the draft. Unmatched players keep their labels until
        you assign them.
      </p>
      {players.map((p) => {
        const contacts = draft.contacts.filter((c) => c.player === p.id);
        const times =
          contacts.length > 1
            ? [contacts[0].time, contacts.at(-1)!.time]
            : contacts.length
              ? [Math.max(0, contacts[0].time - 0.5), contacts[0].time]
              : [];

        return (
          <div key={p.id} className="flex flex-col gap-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <strong className="max-w-full break-words">
                {p.label} · {p.number === null ? "Number unclear" : "#" + p.number}
              </strong>
              {p.name && <span>Suggested {p.name}</span>}
              {p.name && !p.match && (
                <span className={CALLOUT_WARN}>Check this suggestion against the current set.</span>
              )}
              <span className="text-text-dim">
                {contacts.length} pending · {contacts.filter((c) => c.basis === "review" || c.uncertain?.length).length}{" "}
                uncertain
              </span>
              {url && times.length > 0 && (
                <Button size="sm" variant="text" onClick={() => setShow(show === p.id ? "" : p.id)}>
                  {show === p.id ? "Hide frames" : "Show frames"}
                </Button>
              )}
            </div>
            {url && show === p.id && (
              <div className="grid grid-cols-2 gap-2">
                {times.map((t, i) => (
                  <video
                    key={i}
                    aria-label={p.label + " at " + t + " seconds"}
                    muted
                    controls
                    playsInline
                    className="w-full"
                    src={url + "#t=" + t}
                  />
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Select
                ariaLabel={"Match " + p.label}
                value={p.match ?? ""}
                options={[{ value: "", label: "Unmatched" }, ...data.players.map((n) => ({ value: n, label: n }))]}
                onValueChange={(match) => update(p.id, { match: match || undefined })}
              />
              <Select
                ariaLabel={"Role of " + p.label}
                value={p.role ?? ""}
                options={[{ value: "", label: "Role unknown" }, ...POSITIONS.map((n) => ({ value: n, label: n }))]}
                onValueChange={(role) => update(p.id, { role: role || undefined })}
              />
              <Select
                ariaLabel={"Starting slot of " + p.label}
                value={String(p.slot ?? "")}
                options={[
                  { value: "", label: "No starting slot" },
                  ...["I", "II", "III", "IV", "V", "VI"].map((n, i) => ({ value: String(i + 1), label: "Slot " + n })),
                ]}
                onValueChange={(slot) => update(p.id, { slot: Number(slot) || undefined })}
              />
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" paired onClick={onBack}>
          Back
        </Button>
        <Button onClick={() => onApply({ ...draft, astra: { ...info, players } })}>Apply to pending contacts</Button>
      </div>
    </>
  );
}
