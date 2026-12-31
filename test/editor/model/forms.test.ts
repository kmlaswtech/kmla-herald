import { describe, expect, it } from "vitest";
import {
  checkItem,
  keepClosed,
  readForm,
} from "../../../app/features/editor/model/forms";

function form(values: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values))
    for (const item of [value].flat()) data.append(name, item);
  return data;
}

const story = {
  title: " The stories we carry ",
  category: "Feature",
  deck: "Little moments.",
  date: "2027-01-02",
  image: "/media/a/campus.webp",
  credit: "",
  pdf: "",
  body: "<p>Text</p>",
};

describe("story form", () => {
  it("keeps what was filled in", () => {
    expect(readForm("stories", form(story))).toEqual({
      title: "The stories we carry",
      category: "Feature",
      deck: "Little moments.",
      date: "2027-01-02",
      image: "/media/a/campus.webp",
      body: "<p>Text</p>",
      draft: false,
    });
  });

  it("treats an empty editor as no text", () => {
    const empty = { ...story, body: "<p></p><p>&nbsp;</p>" };
    expect(readForm("stories", form(empty)).body).toBeUndefined();
    const photo = {
      ...story,
      body: '<figure><img src="/media/a.webp"></figure>',
    };
    expect(readForm("stories", form(photo)).body).toContain("<img");
  });

  it("drops the empty lines the editor leaves at the end", () => {
    const body = "<p>One</p><p></p><p>Two</p><p></p><p></p>";
    expect(readForm("stories", form({ ...story, body })).body).toBe(
      "<p>One</p><p></p><p>Two</p>",
    );
  });

  it("saves a half-finished draft but does not publish it", () => {
    const draft = form({ title: "Idea", category: "News", draft: "true" });
    const fields = readForm("stories", draft);
    expect(checkItem("stories", "idea", fields)).toBeNull();
    expect(checkItem("stories", "idea", { ...fields, draft: false })).toBe(
      "Before publishing, add: summary, publication date, cover photo, story text or a PDF.",
    );
  });

  it("needs a headline even for a draft", () => {
    expect(
      checkItem("stories", "x", readForm("stories", form({ draft: "true" }))),
    ).toBe("Add a headline first.");
  });

  it("publishes a story that is only a PDF", () => {
    const fields = readForm(
      "stories",
      form({ ...story, body: "", pdf: "/media/a/story.pdf" }),
    );
    expect(checkItem("stories", "x", fields)).toBeNull();
  });

  it("refuses files from other places and unknown sections", () => {
    const check = (changes: object) =>
      checkItem(
        "stories",
        "x",
        readForm("stories", form({ ...story, ...changes })),
      );
    expect(check({ image: "https://evil.example/a.png" })).toMatch(/upload/i);
    expect(check({ pdf: "javascript:alert(1)" })).toMatch(/upload/i);
    expect(check({ category: "Sports" })).toMatch(/category/);
  });
});

describe("edition form", () => {
  const edition = {
    number: "73",
    title: "New Leaves",
    season: "March 2027",
    cover: "/media/a/cover.webp",
    pdf: "/media/a/73.pdf",
    pages: "60",
  };
  it("reads the numbers as numbers", () => {
    const fields = readForm("editions", form(edition));
    expect(fields).toMatchObject({ number: 73, pages: 60 });
    expect(checkItem("editions", "edition-73", fields)).toBeNull();
  });

  it("protects the permanent archive", () => {
    const fields = readForm("editions", form({ ...edition, number: "72" }));
    expect(checkItem("editions", "edition-72", fields)).toBe(
      "Edition 72 is already in the permanent archive.",
    );
  });

  it("needs a whole number and a PDF", () => {
    const check = (changes: object) =>
      checkItem(
        "editions",
        "x",
        readForm("editions", form({ ...edition, ...changes })),
      );
    expect(check({ number: "7.5" })).toMatch(/number/);
    expect(check({ pdf: "" })).toBe("Before publishing, add: edition PDF.");
  });
});

describe("poll form", () => {
  const poll = {
    question: "Best booth?",
    date: "2027-01-02",
    option: ["Robotics", " ", "Debate"],
    closes_at: "2027-02-01T18:00",
  };
  it("drops blank choices and reads the closing time as Korea time", () => {
    const fields = readForm("polls", form(poll));
    expect(fields).toEqual({
      question: "Best booth?",
      date: "2027-01-02",
      options: ["Robotics", "Debate"],
      closes_at: "2027-02-01 18:00",
      closed: false,
      draft: false,
    });
    expect(checkItem("polls", "best-booth", fields)).toBeNull();
  });

  it("needs two different choices", () => {
    const check = (option: string[]) =>
      checkItem("polls", "x", readForm("polls", form({ ...poll, option })));
    expect(check(["Robotics"])).toMatch(/2 to 6/);
    expect(check(["Robotics", "Robotics"])).toMatch(/distinct|different/);
  });

  it("never reopens a poll that has closed", () => {
    const now = Date.parse("2027-03-01T00:00:00Z");
    const next = readForm("polls", form({ ...poll, closes_at: "" }));
    const before = { ...next, closes_at: "2027-02-01 18:00" };
    expect(keepClosed(before, next, now).closed).toBe(true);
    expect(keepClosed({ ...next, closed: true }, next, now).closed).toBe(true);
    // Hiding it as a draft first does not get around that.
    const hidden = keepClosed(before, { ...next, draft: true }, now);
    expect(keepClosed(hidden, next, now).closed).toBe(true);
  });

  it("leaves open and unpublished polls alone", () => {
    const now = Date.parse("2027-01-15T00:00:00Z");
    const next = readForm("polls", form(poll));
    expect(keepClosed(null, next, now).closed).toBe(false);
    expect(keepClosed(next, next, now).closed).toBe(false);
    const late = Date.parse("2027-03-01T00:00:00Z");
    expect(keepClosed({ ...next, draft: true }, next, late).closed).toBe(false);
  });
});
