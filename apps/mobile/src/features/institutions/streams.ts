/** Streams the public record does not name yet, each opened and checked. */
const KNOWN: Readonly<Record<string, string>> = {
  "chengdu-research-base": "https://www.ipanda.com/",
  ccrcgp: "https://www.ipanda.com/",
  "san-diego-zoo": "https://zoo.sandiegozoo.org/cams/giant-panda-cam",
};

export function streamOf(institution: string, recorded: string | null | undefined): string | null {
  return recorded || (KNOWN[institution] ?? null);
}
