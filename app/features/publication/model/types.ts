export const heraldCategories = [
  "Feature",
  "News",
  "Editorial",
  "misc",
] as const;
export type HeraldCategory = (typeof heraldCategories)[number];

export interface HeraldArticle {
  id: string;
  title: string;
  category: HeraldCategory;
  deck: string;
  /** HTML from the story editor. */
  body: string;
  /** An uploaded PDF shown below the text. */
  pdf?: string;
  image: string;
  credit: string;
  date: string;
}

export interface HeraldEdition {
  id: string;
  title: string;
  issue: string;
  season: string;
  cover?: string;
  pdf?: string;
  pages?: number;
  sample?: boolean;
}
