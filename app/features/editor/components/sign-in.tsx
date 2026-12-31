import { useSyncExternalStore } from "react";
import { Form, Link, useNavigation } from "react-router";

const subscribe = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

/**
 * Opening a link only shows this page; the button uses it up. Chat apps open links by
 * themselves to preview them, which would otherwise spend a link before anyone saw it.
 */
export function SignIn({
  name,
  error,
}: {
  /** The editor already signed in here, if any. */
  name: string | null;
  error?: string;
}) {
  const busy = useNavigation().state !== "idle";
  const address = useSyncExternalStore(
    subscribe,
    () => location.href,
    () => "",
  );
  const token = address.split("#")[1] ?? "";
  const inKakaoTalk = useSyncExternalStore(
    subscribe,
    () => /KAKAOTALK/i.test(navigator.userAgent),
    () => false,
  );

  return (
    <main id="content" className="editor sign-in">
      <p className="section-label">Minjok Herald</p>
      <h1>Editors</h1>
      {error ? (
        <p className="notice form-error" role="alert">
          {error}
        </p>
      ) : token ? (
        <>
          {inKakaoTalk && (
            <div className="notice">
              <p>
                This is KakaoTalk’s own browser. Open the link in Chrome or
                Safari first, or you will be signed in only inside KakaoTalk.
              </p>
              <a
                className="button primary"
                href={`kakaotalk://web/openExternal?url=${encodeURIComponent(address)}`}
              >
                Open in my browser
              </a>
            </div>
          )}
          <p>
            This link works once. You will stay signed in on this device, so use
            your own phone or computer.
          </p>
          <Form method="post">
            <input type="hidden" name="token" value={token} />
            <button
              className={inKakaoTalk ? "button" : "button primary"}
              disabled={busy}
            >
              {inKakaoTalk ? "Sign in here anyway" : "Sign in"}
            </button>
          </Form>
        </>
      ) : (
        !name && (
          <p>Stories are written here. To sign in, ask an editor for a link.</p>
        )
      )}
      {name && (
        <p>
          You are signed in as {name}.{" "}
          <Link to="/editor">Go to the editor</Link>
        </p>
      )}
      <Link className="text-link" to="/">
        ← Front page
      </Link>
    </main>
  );
}
