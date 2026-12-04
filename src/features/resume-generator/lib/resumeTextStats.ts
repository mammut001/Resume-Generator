import type { ResumeData } from '@/types/resume';

export type ResumeTextStats = {
  words: number;
  characters: number;
};

const CJK_CHAR = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

/** Collects the user-visible resume text (not the title, ids, template or design settings). */
export function collectResumeText(resume: ResumeData): string[] {
  const { personal } = resume;
  return [
    personal.fullName,
    personal.headline,
    personal.email,
    personal.phone,
    personal.location,
    personal.website,
    personal.extraLink,
    personal.linkedin,
    personal.github,
    resume.summary,
    ...resume.experience.flatMap(item => [item.company, item.role, item.location, item.startDate, item.endDate, ...item.bullets]),
    ...resume.education.flatMap(item => [item.school, item.degree, item.field, item.location, item.startDate, item.endDate, ...(item.details ?? [])]),
    ...resume.skills.flatMap(item => [item.category, ...item.items]),
    ...resume.projects.flatMap(item => [item.name, item.description, item.url, ...item.bullets]),
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
}

/**
 * Words: whitespace-separated tokens, with every CJK character counted as one word
 * (CJK text has no spaces). Characters: all characters except whitespace.
 */
export function countText(chunks: string[]): ResumeTextStats {
  let words = 0;
  let characters = 0;
  for (const chunk of chunks) {
    characters += Array.from(chunk.replace(/\s+/g, '')).length;
    const cjkCount = chunk.match(CJK_CHAR)?.length ?? 0;
    const rest = chunk.replace(CJK_CHAR, ' ').trim();
    words += cjkCount + (rest ? rest.split(/\s+/).length : 0);
  }
  return { words, characters };
}

export function getResumeTextStats(resume: ResumeData): ResumeTextStats {
  return countText(collectResumeText(resume));
}
