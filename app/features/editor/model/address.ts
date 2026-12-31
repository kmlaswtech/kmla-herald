/** Text as part of a web address: lower case, words joined by hyphens, Korean letters kept. */
export function addressFrom(text: string) {
  const words = text
    .normalize("NFC")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  let address = "";
  for (const word of words) {
    const longer = address ? `${address}-${word}` : word.slice(0, 80);
    if (longer.length > 80) break;
    address = longer;
  }
  return address;
}
