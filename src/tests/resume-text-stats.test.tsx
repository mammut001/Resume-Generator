// @vitest-environment jsdom

import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { ResumeEditorPanel } from '@/features/resume-generator/components/ResumeEditorPanel';
import { getDefaultResume } from '@/features/resume-generator/data/defaultResume';
import { countText, getResumeTextStats } from '@/features/resume-generator/lib/resumeTextStats';
import { createResumeDocument } from '@/features/resume-generator/lib/resumePersistence';
import { useResumeGeneratorStore } from '@/features/resume-generator/store/resumeGeneratorStore';
import { translate, useLocaleStore } from '@/i18n';

vi.mock('@/features/resume-generator/lib/typstRenderer', () => ({
  renderTypst: vi.fn(async () => ({ ok: true, svgHtml: '<svg></svg>' })),
  renderTypstToPdf: vi.fn(async () => ({ ok: true, pdfBlob: new Blob(['pdf'], { type: 'application/pdf' }) })),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe('resume text stats', () => {
  it('counts whitespace-separated words and non-whitespace characters', () => {
    expect(countText(['Hello  world', 'a b\nc'])).toEqual({ words: 5, characters: 13 });
    expect(countText([])).toEqual({ words: 0, characters: 0 });
  });

  it('counts each CJK character as one word and handles mixed text', () => {
    expect(countText(['负责后端开发'])).toEqual({ words: 6, characters: 6 });
    expect(countText(['使用 React 开发'])).toEqual({ words: 5, characters: 9 });
  });

  it('counts resume content but ignores title, ids and empty fields', () => {
    const resume = {
      ...getDefaultResume('en'),
      title: 'Ignored title words',
      personal: { fullName: 'Ada Lovelace', headline: '', email: '', phone: '', location: '' },
      summary: 'Writes programs',
      experience: [{ id: 'e1', company: 'Acme', role: 'Engineer', startDate: '', endDate: '', bullets: ['Built things'] }],
      education: [],
      skills: [{ id: 's1', category: 'Languages', items: ['TypeScript', 'Rust'] }],
      projects: [],
    };
    expect(getResumeTextStats(resume)).toEqual({ words: 11, characters: 'AdaLovelaceWritesprogramsAcmeEngineerBuiltthingsLanguagesTypeScriptRust'.length });
  });

  it.each([['en', 'Words:'], ['zh-CN', '词数：']] as const)('shows the indicator in the content tab (%s)', async (locale, label) => {
    useLocaleStore.getState().setLocale(locale);
    const doc = createResumeDocument(getDefaultResume(locale));
    useResumeGeneratorStore.setState({
      documents: [doc],
      activeDocumentId: doc.id,
      resume: doc.resume,
      hasDismissedOnboarding: true,
    });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<ResumeEditorPanel />);
    });

    const stats = getResumeTextStats(doc.resume);
    const el = container.querySelector('[data-testid="resume-text-stats"]');
    expect(el?.textContent).toBe(translate(locale, 'editor.textStats', { words: stats.words, characters: stats.characters }));
    expect(el?.textContent).toContain(label);
    expect(stats.words).toBeGreaterThan(0);

    await act(async () => {
      root.unmount();
    });
    container.remove();
    useLocaleStore.getState().setLocale('en');
  });
});
