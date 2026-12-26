import { describe, expect, it } from "vitest";
import { publicationMetadata } from "../../../app/features/publication/model/metadata";

describe("browser tab names", () => {
  const page = { description: "Stories", path: "/" };

  it("is just the newspaper's name on the front page", () => {
    const meta = publicationMetadata({ ...page, title: "Minjok Herald" });
    expect(meta).toContainEqual({ title: "Minjok Herald" });
  });

  it("puts other pages' names first", () => {
    const meta = publicationMetadata({ ...page, title: "Edition archive" });
    expect(meta).toContainEqual({ title: "Edition archive · Minjok Herald" });
  });
});
