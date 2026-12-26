import { Link, useLocation, useSearchParams } from "react-router";
import { heraldCategories } from "~/features/publication/model/types";
import { BannerMotion } from "./banner-motion";
import { DisplayMenu } from "./display-menu";
import { useSeasonTheme } from "./season-theme";

export function Masthead() {
  const { banner, bannerSizes, season, moving } = useSeasonTheme();
  const [params] = useSearchParams();
  const section = params.get("section");
  const { pathname } = useLocation();
  return (
    <header className="masthead">
      <div className="utility">
        <a className="pill" href="https://kmla.online/menu">
          ← KMLA Online
        </a>
        <div className="utility-actions">
          <DisplayMenu />
        </div>
      </div>
      <Link to="/" className="banner-link" aria-label="Minjok Herald home">
        <img
          className="banner"
          src={banner}
          srcSet={bannerSizes}
          sizes="100vw"
          width="1640"
          height="840"
          alt={`Minjok Herald — ${season} illustration`}
          fetchPriority="high"
        />
        {moving && <BannerMotion season={season} />}
      </Link>
      <nav className="section-nav" aria-label="Story sections">
        <div>
          <Link
            to="/"
            aria-current={pathname === "/" && !section ? "page" : undefined}
          >
            All stories
          </Link>
          {heraldCategories.map((item) => (
            <Link
              key={item}
              to={`/?section=${item}`}
              aria-current={
                pathname === "/" && section === item ? "page" : undefined
              }
            >
              {item}
            </Link>
          ))}
          {pathname === "/editions" ? (
            <Link to="/" className="archive-nav">
              ← Front page
            </Link>
          ) : (
            <Link to="/editions" className="archive-nav">
              <span className="on-desktop">Edition archive ↗</span>
              <span className="on-phone">Archive ↗</span>
            </Link>
          )}
        </div>
      </nav>
      <div className="motto">
        <p>Written/Edited by students, for students</p>
      </div>
    </header>
  );
}
