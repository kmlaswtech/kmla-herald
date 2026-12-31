import { useState } from "react";
import { Form, useNavigation } from "react-router";
import type { listPeople } from "../data/people.server";
import { formatMoment } from "../model/labels";

type PeopleList = Awaited<ReturnType<typeof listPeople>>;

export function People({
  me,
  editors,
  invitations,
  result,
}: PeopleList & {
  me: number;
  result?: { error: string } | { name: string; link: string };
}) {
  const busy = useNavigation().state !== "idle";
  return (
    <>
      <div className="list-heading">
        <h1>People</h1>
      </div>
      <p className="small-note">
        Every editor can write, publish, invite and remove people.
      </p>

      <Form method="post" className="invite-form">
        <label htmlFor="invite-name">Invite someone</label>
        <div>
          <input
            id="invite-name"
            type="text"
            name="name"
            placeholder="Their name"
            required
            maxLength={60}
          />
          <button className="button primary" disabled={busy}>
            Make a link
          </button>
        </div>
      </Form>
      {result &&
        ("error" in result ? (
          <p className="notice form-error" role="alert">
            {result.error}
          </p>
        ) : (
          <InvitationLink key={result.link} {...result} />
        ))}

      <h2>Editors</h2>
      <ul className="item-list">
        {editors.map((editor) => (
          <li key={editor.id}>
            <div>
              <strong>
                {editor.name}
                {editor.id === me && " (you)"}
              </strong>
              <span>
                {editor.seenAt
                  ? `Last here ${formatMoment(editor.seenAt)}`
                  : "Not signed in anywhere"}{" "}
                · added by {editor.addedBy}
              </span>
            </div>
            <Form method="post">
              <input type="hidden" name="editor" value={editor.id} />
              <button className="plain-button" disabled={busy}>
                {editor.id === me ? "Sign in on another device" : "New link"}
              </button>
              {editor.id !== me && (
                <button
                  className="plain-button"
                  name="intent"
                  value="remove"
                  disabled={busy}
                  onClick={(event) => {
                    if (
                      !window.confirm(
                        `Remove ${editor.name}? They will be signed out everywhere.`,
                      )
                    )
                      event.preventDefault();
                  }}
                >
                  Remove
                </button>
              )}
            </Form>
          </li>
        ))}
      </ul>

      {invitations.length > 0 && (
        <>
          <h2>Unused links</h2>
          <ul className="item-list">
            {invitations.map((invitation) => (
              <li key={invitation.id}>
                <div>
                  <strong>{invitation.name}</strong>
                  <span>
                    {invitation.editorId ? "Another device" : "New editor"} ·
                    made by {invitation.createdBy} · works until{" "}
                    {formatMoment(invitation.expiresAt)}
                  </span>
                </div>
                <Form method="post">
                  <input
                    type="hidden"
                    name="invitation"
                    value={invitation.id}
                  />
                  <button
                    className="plain-button"
                    name="intent"
                    value="cancel"
                    disabled={busy}
                  >
                    Cancel link
                  </button>
                </Form>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function InvitationLink({ name, link }: { name: string; link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="notice invitation-link" role="status">
      <p>
        <b>Link for {name}.</b> It works once, for seven days, and is shown only
        now. Send it only to them.
      </p>
      <div>
        <input
          type="text"
          readOnly
          value={link}
          aria-label={`Link for ${name}`}
          onFocus={(event) => event.target.select()}
        />
        <button
          type="button"
          className="button"
          onClick={() => {
            void navigator.clipboard.writeText(link).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
