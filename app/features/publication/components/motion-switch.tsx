import { useSeasonTheme } from "./season-theme";

export function MotionSwitch() {
  const { moving, chooseMotion } = useSeasonTheme();
  return (
    <div className="motion-control">
      <span className="display-label" id="motion-label">
        Banner animation
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={moving}
        aria-labelledby="motion-label"
        onClick={() => chooseMotion(moving ? "off" : "on")}
      />
    </div>
  );
}
