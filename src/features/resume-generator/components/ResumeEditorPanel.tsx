import React from 'react';
import {
  AlignLeft,
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Check,
  ChevronDown,
  Copy,
  Eye,
  FileText,
  FileUp,
  FolderGit2,
  GraduationCap,
  History,
  Languages,
  Laptop,
  Layers,
  Loader2,
  Moon,
  Palette,
  PenLine,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { LOCALE_LABELS, SUPPORTED_LOCALES, type SupportedLocale } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { useThemeStore, type Theme } from '@/lib/themeStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { trackAnalyticsEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils';
import { PdfDocumentAnalysis, PdfIntakeResponse, PdfSelectionRequiredResponse, ResumeData, ResumeIntakeResult, ResumeIntakeUsage } from '@/types/resume';
import { accentPaletteOptions, densityOptions, isValidHexColor, pageSizeOptions, typographyOptions } from '../data/resumeDesign';
import { resolveTemplateId, resumeTemplates } from '../data/resumeTemplates';
import { formatError } from '../lib/formatError';
import { getResumeTextStats } from '../lib/resumeTextStats';
import { formatIntakeWarningMessage } from '../lib/formatIntakeWarning';
import { formatPdfSignalMessage } from '../lib/formatPdfSignal';
import { formatLocaleDateTime } from '@/lib/formatLocaleDate';
import { applyIntakeDraftToResume, getPdfAnalysisTone, type PdfPageRangeValidationError, validatePdfPageRange } from '../lib/pdfIntakeFlow';
import { getDefaultResume } from '../data/defaultResume';
import { generateResumeFromPdf, generateResumeFromText, getIntakeUsage } from '../lib/resumeIntake';
import { isStarterResume, shouldShowFirstRunOnboarding } from '../lib/resumeOnboarding';
import { useResumeGeneratorStore } from '../store/resumeGeneratorStore';
import { ExportSection } from './ExportSection';
import { AddButton, ControlGroup, EmptyState, Field, ItemShell, SegmentedControl } from './editorUi';
import { ghostButtonClass, inputClass, primaryButtonClass, textareaClass } from './editorStyles';
import { ResumeDocumentSwitcher } from './ResumeDocumentSwitcher';
import { ResumeTailoringPanel } from './ResumeTailoringPanel';

export { ExportSection } from './ExportSection';

type StartIntakeMode = 'text' | 'pdf';
type IntakeStatus = 'idle' | 'uploading' | 'extracting' | 'generating' | 'needsSelection' | 'error' | 'success';
type IntakeFailureReason = 'validation' | 'quota' | 'network' | 'server' | 'unknown';

function classifyIntakeFailureReason(error: unknown): IntakeFailureReason {
  const message = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  if (!message) return 'unknown';
  if (/quota|limit|exhaust|too many|429/.test(message)) return 'quota';
  if (/network|fetch|connection|offline|timeout|timed out/.test(message)) return 'network';
  if (/server|internal|unavailable|gateway|50\d/.test(message)) return 'server';
  if (/valid|minimum|too short|unsupported|invalid|required|empty/.test(message)) return 'validation';
  return 'unknown';
}

export function ResumeEditorPanel({
  onInspectPreview,
  isPreviewOpen = false,
}: {
  onInspectPreview?: () => void;
  isPreviewOpen?: boolean;
} = {}) {
  const { resume, documents, renderStatus, hasDismissedOnboarding, dismissOnboarding } = useResumeGeneratorStore();
  const { locale, t } = useI18n();
  const showFirstRunOnboarding = shouldShowFirstRunOnboarding({ documents, hasDismissedOnboarding }, locale);
  const isStarterContent = isStarterResume(resume, locale);
  const [activeTab, setActiveTab] = React.useState(showFirstRunOnboarding ? 'start' : 'content');

  const handleTabChange = React.useCallback((value: string) => {
    setActiveTab(value);
    if (value === 'export') {
      trackAnalyticsEvent('export_tab_viewed', {});
    }
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col border-b border-slate-200 bg-white text-slate-900 shadow-[1px_0_0_rgba(15,23,42,0.02)] lg:flex-none lg:border-b-0 lg:border-r lg:w-[560px] lg:min-w-[460px] lg:max-w-[600px] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      <div className="border-b border-slate-200/70 bg-white px-5 pb-4 pt-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">{t('editor.eyebrow')}</p>
            <h1 className="mt-1 line-clamp-2 text-lg font-semibold leading-6 text-slate-900 dark:text-slate-100" title={resume.title}>{resume.title}</h1>
          </div>

          <div className="w-full space-y-2 sm:w-[280px] sm:shrink-0">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <LanguageSwitcher />
              </div>
              <ThemeSwitcher />
            </div>
            <div className="flex sm:justify-end">
              <StatusPill status={renderStatus} />
            </div>
          </div>
        </div>
        <ResumeDocumentSwitcher className="mt-4" />
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-slate-200/70 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
          <TabsList className="app-tab-list grid h-auto min-h-9 w-full grid-cols-5">
            <TabsTrigger value="start" className="app-tab-trigger min-w-0">
              {t('tabs.start')}
            </TabsTrigger>
            <TabsTrigger value="content" className="app-tab-trigger min-w-0">
              {t('tabs.content')}
            </TabsTrigger>
            <TabsTrigger value="design" className="app-tab-trigger min-w-0">
              {t('tabs.design')}
            </TabsTrigger>
            <TabsTrigger value="tailor" className="app-tab-trigger min-w-0">
              {t('tabs.tailor')}
            </TabsTrigger>
            <TabsTrigger value="export" className="app-tab-trigger min-w-0">
              {t('tabs.export')}
            </TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="min-h-0 flex-1 bg-slate-50/80 dark:bg-slate-950/60">
          <TabsContent value="start" className="m-0 space-y-3.5 p-5">
            <StartIntakeSection
              showOnboarding={showFirstRunOnboarding}
              onDismissOnboarding={dismissOnboarding}
              onGoToContent={() => setActiveTab('content')}
              onGoToTailor={() => setActiveTab('tailor')}
            />
          </TabsContent>

          <TabsContent value="content" className="m-0 space-y-3.5 p-5">
            {isStarterContent ? <ContextHint title={t('onboarding.context.contentTitle')} description={t('onboarding.context.contentDescription')} /> : null}
            <ResumeTextStatsIndicator />
            <BasicsSection />
            <SummarySection />
            <ExperienceSection />
            <EducationSection />
            <SkillsSection />
            <ProjectsSection />
          </TabsContent>

          <TabsContent value="design" className="m-0 space-y-3.5 p-5">
            <DesignSection />
          </TabsContent>

          <TabsContent value="tailor" className="m-0 space-y-3.5 p-5">
            {isStarterContent ? <ContextHint title={t('onboarding.context.tailorTitle')} description={t('onboarding.context.tailorDescription')} /> : null}
            <ResumeTailoringPanel />
          </TabsContent>

          <TabsContent value="export" className="m-0 space-y-3.5 p-5">
            {isStarterContent ? <ContextHint title={t('onboarding.context.exportTitle')} description={t('onboarding.context.exportDescription')} /> : null}
            <ExportSection />
            <VersionHistorySection />
          </TabsContent>
        </ScrollArea>
      </Tabs>
      {onInspectPreview ? (
        <div className="border-t border-slate-200/80 bg-white px-5 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-900">
          <Button
            type="button"
            className={cn(primaryButtonClass, 'h-10 w-full')}
            onClick={onInspectPreview}
            aria-expanded={isPreviewOpen}
            aria-controls="resume-preview-surface"
            data-preview-control="open"
          >
            <Eye className="h-4 w-4" />
            {t('preview.open')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function ThemeSwitcher({ className }: { className?: string } = {}) {
  const { theme, setTheme } = useThemeStore();
  const { t } = useI18n();

  const cycleTheme = () => {
    const sequence: Theme[] = ['system', 'light', 'dark'];
    const nextIndex = (sequence.indexOf(theme) + 1) % sequence.length;
    setTheme(sequence[nextIndex]);
  };

  const getThemeIcon = (targetTheme: Theme) => {
    switch (targetTheme) {
      case 'light':
        return <Sun className="h-3.5 w-3.5 text-amber-500 shrink-0" />;
      case 'dark':
        return <Moon className="h-3.5 w-3.5 text-blue-400 shrink-0" />;
      case 'system':
      default:
        return <Laptop className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />;
    }
  };

  return (
    <div className={cn('space-y-1', className)}>
      <Label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {t('theme.label')}
      </Label>
      <div className="flex items-center gap-1">
        <Select value={theme} onValueChange={value => setTheme(value as Theme)}>
          <SelectTrigger
            aria-label={t('theme.label')}
            title={`${t('theme.label')}: ${t(`theme.${theme}`)}`}
            data-testid="theme-switcher-select"
            className="h-8 min-w-[92px] border-slate-200 bg-white px-2 text-xs text-slate-900 ring-offset-0 focus:ring-1 focus:ring-blue-500 focus:ring-offset-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center gap-1.5">
              {getThemeIcon(theme)}
              <SelectValue />
            </div>
          </SelectTrigger>
          <SelectContent className="border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
            <SelectItem value="system" className="focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-slate-800 dark:focus:text-slate-100">
              <div className="flex items-center gap-2">
                <Laptop className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                <span>{t('theme.system')}</span>
              </div>
            </SelectItem>
            <SelectItem value="light" className="focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-slate-800 dark:focus:text-slate-100">
              <div className="flex items-center gap-2">
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span>{t('theme.light')}</span>
              </div>
            </SelectItem>
            <SelectItem value="dark" className="focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-slate-800 dark:focus:text-slate-100">
              <div className="flex items-center gap-2">
                <Moon className="h-3.5 w-3.5 text-blue-400" />
                <span>{t('theme.dark')}</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          size="icon"
          data-testid="theme-switcher"
          aria-label={`${t('theme.label')}: ${t(`theme.${theme}`)}`}
          title={`${t('theme.label')}: ${t(`theme.${theme}`)}`}
          className="h-8 w-8 shrink-0 border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          onClick={cycleTheme}
        >
          {getThemeIcon(theme)}
        </Button>
      </div>
    </div>
  );
}

function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  const { resume, setResume } = useResumeGeneratorStore();
  const [contentLocale, setContentLocale] = React.useState<SupportedLocale | null>(null);

  // We auto-correct starter samples to always match the current UI locale.
  // This guarantees the yellow "Content is in ..." mismatch banner never appears.
  // If a starter resume from a different locale is somehow present (stale storage,
  // cross-tab, etc.), we silently replace it with the correct locale's sample.
  React.useLayoutEffect(() => {
    for (const candidate of SUPPORTED_LOCALES) {
      if (isStarterResume(resume, candidate)) {
        if (candidate !== locale) {
          // Auto-replace to match current locale (silent, no toast spam)
          setResume(getDefaultResume(locale));
          setContentLocale(locale);
          return;
        }
        setContentLocale(candidate);
        return;
      }
    }
    setContentLocale(null); // content has been edited; no clear locale
  }, [resume, locale]);

  const loadLocalizedSample = () => {
    const sample = getDefaultResume(locale);
    setResume(sample);
    toast.success(t('toast.localeSampleLoaded'), {
      description: t('toast.localeSampleDescription'),
    });
  };

  return (
    <div className="space-y-1">
      <Label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('localeSwitcher.label')}</Label>
      <Select value={locale} onValueChange={value => setLocale(value as SupportedLocale)}>
        <SelectTrigger aria-label={t('localeSwitcher.label')} className="h-8 border-slate-200 bg-white px-2.5 text-xs text-slate-900 ring-offset-0 focus:ring-1 focus:ring-blue-500 focus:ring-offset-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          <div className="flex items-center gap-2">
            <Languages className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <SelectValue />
          </div>
        </SelectTrigger>
        <SelectContent className="border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          {SUPPORTED_LOCALES.map(item => (
            <SelectItem key={item} value={item} className="focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-slate-800 dark:focus:text-slate-100">
              {LOCALE_LABELS[item]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="px-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">{t('localeSwitcher.hint')}</p>
      {contentLocale === null ? (
        <button
          type="button"
          onClick={loadLocalizedSample}
          className="px-0.5 text-left text-[10px] text-blue-600 transition hover:underline"
        >
          {t('localeSwitcher.loadSample', { locale: LOCALE_LABELS[locale] })}
        </button>
      ) : null}
    </div>
  );
}

function StatusPill({ status }: { status: 'idle' | 'rendering' | 'success' | 'error' }) {
  const { t } = useI18n();

  const statusConfig = {
    idle: { label: t('status.idle'), className: 'border-slate-500/40 text-slate-600 dark:border-slate-700 dark:text-slate-400', dot: 'bg-slate-400 dark:bg-slate-500' },
    rendering: { label: t('status.rendering'), className: 'border-primary/30 text-primary dark:border-primary/50 dark:text-blue-400', dot: 'bg-primary' },
    success: { label: t('status.ready'), className: 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400', dot: 'bg-emerald-300 dark:bg-emerald-400' },
    error: { label: t('status.error'), className: 'border-rose-200 text-rose-700 dark:border-rose-900 dark:text-rose-400', dot: 'bg-rose-300 dark:bg-rose-400' },
  }[status];

  return (
    <Badge variant="outline" className={cn('gap-1.5 rounded border bg-slate-50 px-2 py-1 text-[11px] dark:bg-slate-900', statusConfig.className)}>
      {status === 'rendering' ? <Loader2 className="h-3 w-3 animate-spin" /> : <span className={cn('h-1.5 w-1.5 rounded-full', statusConfig.dot)} />}
      {statusConfig.label}
    </Badge>
  );
}

export function StartIntakeSection({
  showOnboarding = false,
  onDismissOnboarding,
  onGoToContent,
  onGoToTailor,
}: {
  showOnboarding?: boolean;
  onDismissOnboarding?: () => void;
  onGoToContent: () => void;
  onGoToTailor?: () => void;
}) {
  const { resume, setResume, saveVersion, setLastIntakeWarnings } = useResumeGeneratorStore();
  const { t } = useI18n();
  const activeTemplate = resumeTemplates.find(template => template.id === resolveTemplateId(resume.templateId)) || resumeTemplates[0];
  const activeTemplateName = t(activeTemplate.nameKey);
  const pdfInputRef = React.useRef<HTMLInputElement | null>(null);
  const pdfStatusTimeoutsRef = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const paragraphTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [activeMode, setActiveMode] = React.useState<StartIntakeMode>('text');
  const [usage, setUsage] = React.useState<ResumeIntakeUsage | null>(null);
  const [text, setText] = React.useState('');
  const [draft, setDraft] = React.useState<ResumeIntakeResult | null>(null);
  const [pdfFile, setPdfFile] = React.useState<File | null>(null);
  const [pdfAnalysis, setPdfAnalysis] = React.useState<PdfDocumentAnalysis | null>(null);
  const [pageSelection, setPageSelection] = React.useState<PdfSelectionRequiredResponse | null>(null);
  const [pageStart, setPageStart] = React.useState('1');
  const [pageEnd, setPageEnd] = React.useState('1');
  const [intakeStatus, setIntakeStatus] = React.useState<IntakeStatus>('idle');
  const [selectedPdfName, setSelectedPdfName] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const isGenerating = intakeStatus === 'generating';
  const isBusy = intakeStatus === 'uploading' || intakeStatus === 'extracting' || intakeStatus === 'generating';

  const refreshUsage = React.useCallback(async () => {
    try {
      setUsage(await getIntakeUsage());
    } catch (err) {
      setError(formatError(err, t));
    }
  }, [t]);

  React.useEffect(() => {
    void refreshUsage();
  }, [refreshUsage]);

  const clearPdfStatusTimers = React.useCallback(() => {
    pdfStatusTimeoutsRef.current.forEach(timeoutId => clearTimeout(timeoutId));
    pdfStatusTimeoutsRef.current = [];
  }, []);

  React.useEffect(() => () => clearPdfStatusTimers(), [clearPdfStatusTimers]);

  // Focus the paragraph textarea whenever the user lands in text intake mode so the
  // "Paste text" action feels like it opens the flow rather than just toggling it.
  React.useEffect(() => {
    if (activeMode !== 'text') return;
    paragraphTextareaRef.current?.focus();
  }, [activeMode]);

  const hydratePageSelectionInputs = React.useCallback((response: PdfSelectionRequiredResponse) => {
    setPageStart(String(response.selectedPageRange?.start || 1));
    setPageEnd(String(response.selectedPageRange?.end || 1));
  }, []);

  const applyPdfResponse = React.useCallback((response: PdfIntakeResponse) => {
    setPdfAnalysis(response.analysis);

    if (response.kind === 'selection_required') {
      if (response.analysis.classification === 'likely_packet') {
        trackAnalyticsEvent('pdf_packet_blocked', {
          pageCount: response.analysis.pageCount,
          signalCodes: response.analysis.signals.map(signal => signal.code),
        });
      }
      setDraft(null);
      setPageSelection(response);
      hydratePageSelectionInputs(response);
      setIntakeStatus('needsSelection');
      return;
    }

    setPageSelection(null);
    setDraft(response.draft);
    setIntakeStatus('success');
    trackAnalyticsEvent('intake_completed', {
      source: 'pdf',
      warningCodes: response.draft.warnings.map(warning => warning.code),
      usedFallback: response.draft.warnings.some(warning => warning.code === 'MODEL_GATEWAY_FAILED' || warning.code === 'MODEL_GATEWAY_NOT_CONFIGURED'),
      usedOcr: response.draft.warnings.some(warning => warning.code === 'PDF_USED_OCR'),
    });
  }, [hydratePageSelectionInputs]);

  const schedulePdfProgress = React.useCallback(() => {
    clearPdfStatusTimers();
    setIntakeStatus('uploading');
    pdfStatusTimeoutsRef.current = [
      setTimeout(() => {
        setIntakeStatus(current => (current === 'uploading' ? 'extracting' : current));
      }, 240),
      setTimeout(() => {
        setIntakeStatus(current => (current === 'uploading' || current === 'extracting' ? 'generating' : current));
      }, 1000),
    ];
  }, [clearPdfStatusTimers]);

  const runPdfImport = React.useCallback(async (
    file: File,
    options?: { pageStart: number; pageEnd: number },
  ) => {
    setActiveMode('pdf');
    setSelectedPdfName(file.name);
    setPdfFile(file);
    setDraft(null);
    setError(null);
    schedulePdfProgress();

    try {
      const response = await generateResumeFromPdf(file, options);
      clearPdfStatusTimers();
      applyPdfResponse(response);
      if (response.kind === 'draft') {
        await refreshUsage();
      }
    } catch (err) {
      clearPdfStatusTimers();
      setError(formatError(err, t));
      setIntakeStatus('error');
      trackAnalyticsEvent('intake_failed', { source: 'pdf', reason: classifyIntakeFailureReason(err) });
      await refreshUsage();
    }
  }, [applyPdfResponse, clearPdfStatusTimers, refreshUsage, schedulePdfProgress, t]);

  const setMode = (mode: StartIntakeMode) => {
    trackAnalyticsEvent('intake_started', { source: mode });
    setActiveMode(mode);
    if (!draft) {
      setError(null);
      setIntakeStatus('idle');
    }
  };

  const handleGenerate = async () => {
    if (text.trim().length < 20) {
      setError(t('intake.paragraph.minimumLengthError'));
      setIntakeStatus('error');
      trackAnalyticsEvent('intake_failed', { source: 'text', reason: 'validation' });
      return;
    }

    setActiveMode('text');
  trackAnalyticsEvent('intake_started', { source: 'text' });
    setPdfAnalysis(null);
    setPageSelection(null);
    setPdfFile(null);
    setIntakeStatus('generating');
    setError(null);
    try {
      const result = await generateResumeFromText(text);
      setDraft(result);
      setIntakeStatus('success');
      trackAnalyticsEvent('intake_completed', {
        source: 'text',
        warningCodes: result.warnings.map(warning => warning.code),
        usedFallback: result.warnings.some(warning => warning.code === 'MODEL_GATEWAY_FAILED' || warning.code === 'MODEL_GATEWAY_NOT_CONFIGURED'),
      });
      await refreshUsage();
    } catch (err) {
      setError(formatError(err, t));
      setIntakeStatus('error');
      trackAnalyticsEvent('intake_failed', { source: 'text', reason: classifyIntakeFailureReason(err) });
      await refreshUsage();
    }
  };

  const handleChoosePdf = () => {
    setActiveMode('pdf');
    trackAnalyticsEvent('intake_started', { source: 'pdf' });
    if (!isBusy && !draft) {
      pdfInputRef.current?.click();
    }
  };

  const handlePdfSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setPdfFile(null);
      setPdfAnalysis(null);
      setPageSelection(null);
      setSelectedPdfName(null);
      setDraft(null);
      setError(t('intake.pdf.invalidFileError'));
      setIntakeStatus('error');
      trackAnalyticsEvent('intake_failed', { source: 'pdf', reason: 'validation' });
      return;
    }

    await runPdfImport(file);
  };

  const handleGenerateFromSelectedPages = async () => {
    if (!pdfFile || !pageSelection) return;

    const validation = validatePdfPageRange(pageStart, pageEnd, pageSelection.analysis.pageCount);
    if (!validation.ok) {
      setError(getPdfPageRangeErrorMessage(validation.error, t));
      return;
    }

    setError(null);
    trackAnalyticsEvent('pdf_page_range_selected', {
      pageCount: pageSelection.analysis.pageCount,
      selectedPageCount: validation.pageRange.end - validation.pageRange.start + 1,
    });
    await runPdfImport(pdfFile, validation.pageRange);
  };

  const handleApplyDraft = () => {
    if (!draft) return;

    setResume(applyIntakeDraftToResume(resume, draft.resume));
    setLastIntakeWarnings(draft.warnings);
    saveVersion(draft.source.kind === 'pdf' ? t('versionHistory.pdfDraftLabel') : t('versionHistory.paragraphDraftLabel'));
    toast.success(t('toast.draftApplied'));
    onGoToContent();
  };

  const handleResetDraft = () => {
    const sourceKind = draft?.source.kind;
    setDraft(null);
    setError(null);
    setPdfAnalysis(null);
    setPageSelection(null);
    setIntakeStatus('idle');

    if (sourceKind === 'pdf') {
      setActiveMode('pdf');
      setPdfFile(null);
      setSelectedPdfName(null);
      setPageStart('1');
      setPageEnd('1');
      return;
    }

    setActiveMode('text');
  };

  const pdfAnalysisTone = getPdfAnalysisTone(pdfAnalysis);

  return (
    <>
      {showOnboarding ? (
        <FirstRunWelcomePanel
          onDismiss={onDismissOnboarding}
          onStartWithSample={() => {
            onDismissOnboarding?.();
            onGoToContent();
          }}
          onPasteText={() => setMode('text')}
          onUploadPdf={handleChoosePdf}
          onTailorLater={onGoToTailor}
        />
      ) : null}

      <div data-coach-target="start">
        <ControlGroup
          title={t('sections.assistedStart')}
          icon={PenLine}
          meta={
            usage
              ? t('intake.usage.startsRemainingWithTemplate', {
                  remaining: usage.remainingAttempts,
                  limit: usage.limit,
                  templateName: activeTemplateName,
                })
              : t('intake.usage.checkingUsage')
          }
          defaultOpen
        >
          <div className="grid gap-2">
            <StartModeCard
              icon={FileText}
              title={t('actions.startFromText')}
              description={t('intake.cards.startFromTextDescription')}
              active={activeMode === 'text'}
              onClick={() => setMode('text')}
            />
            <StartModeCard
              icon={FileUp}
              title={t('actions.uploadPdf')}
              description={t('intake.cards.uploadPdfDescription')}
              active={activeMode === 'pdf'}
              onClick={handleChoosePdf}
              disabled={isBusy || Boolean(draft)}
            />
            <StartModeCard
              icon={PenLine}
              title={t('actions.startManually')}
              description={t('intake.cards.startManuallyDescription')}
              onClick={onGoToContent}
            />
          </div>
        </ControlGroup>
      </div>

      {activeMode === 'text' ? (
        <ControlGroup title={t('sections.paragraphIntake')} icon={FileText} meta={t('intake.paragraph.sourceMaterial')} defaultOpen>
          <Textarea
            ref={paragraphTextareaRef}
            className={cn(textareaClass, 'min-h-36 resize-none')}
            value={text}
            onChange={event => setText(event.target.value)}
            placeholder={t('placeholders.paragraphExample')}
            disabled={isBusy || Boolean(draft)}
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">{t('intake.paragraph.attemptsHelper')}</p>
            <Button className={cn('h-9', primaryButtonClass)} onClick={handleGenerate} disabled={isBusy || Boolean(draft) || text.trim().length < 20 || usage?.remainingAttempts === 0}>
              {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              {t('actions.generateDraft')}
            </Button>
          </div>
          <IntakeStatusNotice mode="text" status={intakeStatus} fallback={Boolean(draft?.warnings.some(warning => warning.code === 'MODEL_GATEWAY_FAILED'))} />
          {error && <p className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs text-rose-700">{error}</p>}
        </ControlGroup>
      ) : (
        <ControlGroup title={t('sections.pdfIntake')} icon={FileUp} meta={t('intake.pdf.uploadMeta')} defaultOpen>
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            aria-label={t('intake.pdf.uploadTitle')}
            onChange={handlePdfSelected}
          />
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-900">{t('intake.pdf.uploadTitle')}</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">{t('intake.pdf.uploadDescription')}</p>
            {selectedPdfName && <p className="mt-3 text-xs text-slate-500">{t('intake.pdf.selectedFile', { fileName: selectedPdfName })}</p>}
          </div>
          {pageSelection && (
            <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-amber-700">{t('intake.pdf.selectionTitle')}</p>
                  <p className="mt-1 text-xs leading-5 text-amber-700">{t('intake.pdf.selectionDescription')}</p>
                </div>
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                  {t(getPdfAnalysisLabelKey(pageSelection.analysis))}
                </Badge>
              </div>

              <p className="text-xs text-amber-700">{t('intake.pdf.pageCount', { count: pageSelection.analysis.pageCount })}</p>

              {pageSelection.warnings.length > 0 && (
                <div className="space-y-1.5">
                  {pageSelection.warnings.map(warning => (
                    <div key={`${warning.code}-${warning.fieldPath || warning.message}`} className="flex gap-2 rounded-md border border-amber-200 bg-slate-50 px-2 py-1.5 text-xs text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{formatIntakeWarningMessage(warning, t)}</span>
                    </div>
                  ))}
                </div>
              )}

              {pageSelection.analysis.signals.length > 0 && (
                <div className="space-y-1.5">
                  {pageSelection.analysis.signals.map(signal => (
                    <div key={signal.code} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-600">
                      {formatPdfSignalMessage(signal, t)}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Field label={t('intake.pdf.pageStartLabel')}>
                  <Input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={pageSelection.analysis.pageCount}
                    value={pageStart}
                    onChange={event => setPageStart(event.target.value)}
                    disabled={isBusy}
                  />
                </Field>
                <Field label={t('intake.pdf.pageEndLabel')}>
                  <Input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={pageSelection.analysis.pageCount}
                    value={pageEnd}
                    onChange={event => setPageEnd(event.target.value)}
                    disabled={isBusy}
                  />
                </Field>
              </div>

              <p className="text-xs text-amber-700">{t('intake.pdf.pageRangeHelper')}</p>

              <Button className={cn('h-9 w-full', primaryButtonClass)} onClick={handleGenerateFromSelectedPages} disabled={isBusy || !pdfFile}>
                {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                {t('actions.generateDraftFromPages')}
              </Button>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">{t('intake.pdf.helper')}</p>
            <Button className={cn('h-9', primaryButtonClass)} onClick={handleChoosePdf} disabled={isBusy || Boolean(draft) || usage?.remainingAttempts === 0}>
              {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              {selectedPdfName ? t('actions.chooseAnotherPdf') : t('actions.choosePdf')}
            </Button>
          </div>
          <IntakeStatusNotice mode="pdf" status={intakeStatus} fileName={selectedPdfName} fallback={Boolean(draft?.warnings.some(warning => warning.code === 'MODEL_GATEWAY_FAILED'))} />
          {error && <p className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs text-rose-700">{error}</p>}
        </ControlGroup>
      )}

      {draft && (
        <ControlGroup title={t('sections.reviewDraft')} icon={Check} meta={t('intake.review.confidence', { count: Math.round(draft.confidence.overall * 100) })} defaultOpen>
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
            <DraftStat label={t('intake.review.source')} value={t(draft.source.kind === 'pdf' ? 'intake.sourceKind.pdf' : 'intake.sourceKind.text')} />
            <DraftStat label={t('intake.review.template')} value={activeTemplateName} />
            <DraftStat label={t('intake.review.experience')} value={draft.resume.experience.length} />
            <DraftStat label={t('intake.review.education')} value={draft.resume.education.length} />
            <DraftStat label={t('intake.review.skillGroups')} value={draft.resume.skills.length} />
            <DraftStat label={t('intake.review.warnings')} value={draft.warnings.length} />
            {draft.source.kind === 'pdf' && pdfAnalysis && (
              <DraftStat label={t('intake.review.documentRisk')} value={t(getPdfAnalysisLabelKey(pdfAnalysis))} />
            )}
            {draft.source.kind === 'pdf' && pdfAnalysis?.analyzedPageRange && (
              <DraftStat label={t('intake.review.pageRange')} value={t('intake.review.pageRangeValue', {
                start: pdfAnalysis.analyzedPageRange.start,
                end: pdfAnalysis.analyzedPageRange.end,
                count: pdfAnalysis.pageCount,
              })} />
            )}
          </div>

          {draft.source.kind === 'pdf' && pdfAnalysis && (pdfAnalysisTone !== 'normal' || pdfAnalysis.analyzedPageRange || pdfAnalysis.signals.length > 0) && (
            <div className={cn(
              'space-y-2 rounded-md border p-3',
              pdfAnalysisTone === 'blocked' && 'border-rose-200 bg-rose-50',
              pdfAnalysisTone === 'review' && 'border-amber-200 bg-amber-50',
              pdfAnalysisTone === 'normal' && 'border-slate-200 bg-slate-50',
            )}>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-900">{t('intake.review.analysisTitle')}</p>
                <Badge variant="outline" className={cn(
                  pdfAnalysisTone === 'blocked' && 'border-rose-200 bg-rose-50 text-rose-700',
                  pdfAnalysisTone === 'review' && 'border-amber-200 bg-amber-50 text-amber-700',
                  pdfAnalysisTone === 'normal' && 'border-slate-200 bg-slate-50 text-slate-600',
                )}>
                  {t(getPdfAnalysisLabelKey(pdfAnalysis))}
                </Badge>
              </div>

              <p className="text-xs text-slate-500">
                {pdfAnalysis.analyzedPageRange
                  ? t('intake.review.pageRangeValue', {
                      start: pdfAnalysis.analyzedPageRange.start,
                      end: pdfAnalysis.analyzedPageRange.end,
                      count: pdfAnalysis.pageCount,
                    })
                  : t('intake.pdf.pageCount', { count: pdfAnalysis.pageCount })}
              </p>

              {pdfAnalysis.signals.length > 0 && (
                <div className="space-y-1.5">
                  {pdfAnalysis.signals.map(signal => (
                    <div key={signal.code} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-600">
                      {formatPdfSignalMessage(signal, t)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {draft.warnings.some(warning => warning.code === 'MODEL_GATEWAY_FAILED') && (
            <div role="alert" className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-rose-800">
              <p className="text-sm font-semibold">{t('intake.warningMessages.modelGatewayFailedTitle')}</p>
              <p className="mt-1 text-xs leading-5">{t('intake.warningMessages.modelGatewayFailed')}</p>
            </div>
          )}

          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-900">{draft.resume.personal.fullName}</p>
            <p className="mt-1 text-xs text-slate-500">{draft.resume.personal.headline}</p>
            <p className="mt-2 line-clamp-3 text-xs text-slate-500">{draft.resume.summary}</p>
          </div>

          {draft.warnings.some(warning => warning.code !== 'MODEL_GATEWAY_FAILED') && (
            <div className="space-y-1.5">
              {draft.warnings.filter(warning => warning.code !== 'MODEL_GATEWAY_FAILED').map(warning => (
                <div key={`${warning.code}-${warning.fieldPath || warning.message}`} className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-700">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{formatIntakeWarningMessage(warning, t)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <Button variant="outline" className={cn('h-9 flex-1 justify-start', ghostButtonClass)} onClick={handleResetDraft}>
              <ArrowLeft className="h-4 w-4" />
              {draft.source.kind === 'pdf' ? t('actions.chooseAnotherPdf') : t('actions.editInput')}
            </Button>
            <Button className={cn('h-9 flex-1', primaryButtonClass)} onClick={handleApplyDraft}>
              <Check className="h-4 w-4" />
              {t('actions.applyDraft')}
            </Button>
          </div>
        </ControlGroup>
      )}
    </>
  );
}

function FirstRunWelcomePanel({
  onDismiss,
  onStartWithSample,
  onPasteText,
  onUploadPdf,
  onTailorLater,
}: {
  onDismiss?: () => void;
  onStartWithSample: () => void;
  onPasteText: () => void;
  onUploadPdf: () => void;
  onTailorLater?: () => void;
}) {
  const { t } = useI18n();
  const valueProps = ['intake', 'draft', 'export'] as const;

  React.useEffect(() => {
    trackAnalyticsEvent('onboarding_viewed', { surface: 'start_tab' });
  }, []);

  const handleDismiss = () => {
    trackAnalyticsEvent('onboarding_dismissed', { surface: 'start_tab' });
    onDismiss?.();
  };

  const handleStartWithSample = () => {
    trackAnalyticsEvent('start_action_clicked', { action: 'sample' });
    onStartWithSample();
  };

  const handlePasteText = () => {
    trackAnalyticsEvent('start_action_clicked', { action: 'paste_text' });
    onPasteText();
  };

  const handleUploadPdf = () => {
    trackAnalyticsEvent('start_action_clicked', { action: 'upload_pdf' });
    onUploadPdf();
  };

  return (
    <section className="space-y-3 rounded-md border border-blue-200 bg-blue-50 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600">{t('onboarding.eyebrow')}</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">{t('onboarding.title')}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">{t('onboarding.description')}</p>
        </div>
        {onDismiss ? (
          <Button type="button" variant="outline" className="h-8 shrink-0 border-slate-300 bg-white px-2 text-xs text-slate-700 hover:bg-slate-100" onClick={handleDismiss}>
            {t('onboarding.dismiss')}
          </Button>
        ) : null}
      </div>

      <ol className="grid gap-2 sm:grid-cols-3">
        {valueProps.map((prop, index) => (
          <li key={prop} className="rounded border border-slate-200 bg-white px-3 py-2.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{index + 1}</span>
            <span className="mt-2 block text-xs font-medium leading-5 text-slate-700">{t(`onboarding.valueProps.${prop}`)}</span>
          </li>
        ))}
      </ol>

      <div className="grid gap-2 sm:grid-cols-3">
        <Button type="button" className={cn('h-auto min-w-0 justify-start whitespace-normal p-3 text-left', primaryButtonClass)} onClick={handleStartWithSample}>
          <Sparkles className="h-4 w-4 shrink-0" />
          <span className="min-w-0 leading-5">{t('onboarding.actions.startWithSample')}</span>
        </Button>
        <Button type="button" variant="outline" className="h-auto min-w-0 justify-start whitespace-normal border-slate-300 bg-white p-3 text-left text-slate-800 hover:bg-slate-100" onClick={handlePasteText}>
          <FileText className="h-4 w-4 shrink-0" />
          <span className="min-w-0 leading-5">{t('onboarding.actions.pasteText')}</span>
        </Button>
        <Button type="button" variant="outline" className="h-auto min-w-0 justify-start whitespace-normal border-slate-300 bg-white p-3 text-left text-slate-800 hover:bg-slate-100" onClick={handleUploadPdf}>
          <FileUp className="h-4 w-4 shrink-0" />
          <span className="min-w-0 leading-5">{t('onboarding.actions.uploadPdf')}</span>
        </Button>
      </div>

      <p className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] leading-4 text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5" />
        {t('onboarding.localOnlyNote')}
      </p>

      <button type="button" className="block text-left text-xs leading-5 text-slate-500 hover:text-slate-700" onClick={onTailorLater}>
        {t('onboarding.tailorLater')}
      </button>
    </section>
  );
}

function ResumeTextStatsIndicator() {
  const resume = useResumeGeneratorStore(state => state.resume);
  const { t } = useI18n();
  const stats = React.useMemo(() => getResumeTextStats(resume), [resume]);

  return (
    <p className="px-1 text-xs tabular-nums text-slate-500 dark:text-slate-400" data-testid="resume-text-stats">
      {t('editor.textStats', { words: stats.words, characters: stats.characters })}
    </p>
  );
}

function ContextHint({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-xs font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
    </div>
  );
}

function StartModeCard({
  icon: Icon,
  title,
  description,
  active,
  disabled,
  onClick,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={Boolean(active)}
      className={cn(
        'flex min-h-[76px] items-start gap-3 rounded-md border p-3 text-left transition',
        active ? 'border-primary/35 bg-blue-50/80 text-primary shadow-sm shadow-blue-100/70' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50',
        disabled && 'cursor-not-allowed opacity-50 hover:bg-slate-50',
      )}
    >
      <span className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
        active ? 'border-blue-200 bg-white text-blue-600' : 'border-slate-200 bg-slate-50 text-slate-500',
      )}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-slate-900">{title}</span>
        <span className="mt-1 block text-[11px] leading-4 text-slate-500">{description}</span>
      </span>
    </button>
  );
}

function DraftStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function IntakeStatusNotice({ mode, status, fileName, fallback = false }: { mode: StartIntakeMode; status: IntakeStatus; fileName?: string | null; fallback?: boolean }) {
  const { t } = useI18n();

  if (status === 'success' && fallback) {
    return (
      <div role="alert" className="flex items-start gap-2 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-2 text-xs text-rose-800">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{t('intake.warningMessages.modelGatewayFailed')}</span>
      </div>
    );
  }

  const config = {
    idle: {
      icon: mode === 'pdf' ? FileUp : FileText,
      className: 'border-slate-200 bg-slate-50 text-slate-500',
      label: mode === 'pdf' ? t('intake.notices.idlePdf') : t('intake.notices.idleText'),
    },
    uploading: {
      icon: Loader2,
      className: 'border-blue-200 bg-blue-100 text-blue-700',
      label: t('intake.notices.uploading', { fileName: fileName || t('common.pdf') }),
    },
    extracting: {
      icon: Loader2,
      className: 'border-blue-200 bg-blue-100 text-blue-700',
      label: t('intake.notices.extracting'),
    },
    generating: {
      icon: Loader2,
      className: 'border-blue-200 bg-blue-100 text-blue-700',
      label: mode === 'pdf' ? t('intake.notices.generatingPdf') : t('intake.notices.generatingText'),
    },
    needsSelection: {
      icon: AlertTriangle,
      className: 'border-amber-200 bg-amber-50 text-amber-700',
      label: t('intake.notices.selectionRequired'),
    },
    error: {
      icon: AlertTriangle,
      className: 'border-rose-200 bg-rose-50 text-rose-700',
      label: mode === 'pdf' ? t('intake.notices.errorPdf') : t('intake.notices.errorText'),
    },
    success: {
      icon: Check,
      className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      label: mode === 'pdf' ? t('intake.notices.successPdf') : t('intake.notices.successText'),
    },
  }[status];

  const Icon = config.icon;

  return (
    <div className={cn('flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs', config.className)}>
      <Icon className={cn('h-3.5 w-3.5 shrink-0', status === 'uploading' || status === 'extracting' || status === 'generating' ? 'animate-spin' : '')} />
      <span>{config.label}</span>
    </div>
  );
}

function getPdfAnalysisLabelKey(analysis: PdfDocumentAnalysis): 'intake.analysis.singleResume' | 'intake.analysis.likelyPacket' | 'intake.analysis.uncertain' {
  switch (analysis.classification) {
    case 'likely_packet':
      return 'intake.analysis.likelyPacket';
    case 'uncertain':
      return 'intake.analysis.uncertain';
    default:
      return 'intake.analysis.singleResume';
  }
}

function getPdfPageRangeErrorMessage(error: PdfPageRangeValidationError, t: (key: any, params?: any) => string): string {
  switch (error) {
    case 'missing':
      return t('intake.pdf.rangeRequiredError');
    case 'integer':
      return t('intake.pdf.rangeIntegerError');
    case 'order':
      return t('intake.pdf.rangeOrderError');
    case 'bounds':
      return t('intake.pdf.rangeBoundsError');
    default:
      return t('intake.pdf.rangeIntegerError');
  }
}

function BasicsSection() {
  const { resume, setResume, updatePersonal } = useResumeGeneratorStore();
  const { t } = useI18n();
  const { personal } = resume;

  return (
    <ControlGroup title={t('sections.basics')} icon={UserRound} meta={t('meta.identityAndContact')} defaultOpen>
      <Field label={t('fields.resumeTitle')}>
        <Input className={inputClass} value={resume.title} onChange={event => setResume({ ...resume, title: event.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('fields.fullName')}>
          <Input className={inputClass} value={personal.fullName} onChange={event => updatePersonal({ fullName: event.target.value })} placeholder={t('placeholders.fullName')} />
        </Field>
        <Field label={t('fields.headline')}>
          <Input className={inputClass} value={personal.headline} onChange={event => updatePersonal({ headline: event.target.value })} placeholder={t('placeholders.headline')} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('fields.email')}>
          <Input className={inputClass} type="email" value={personal.email} onChange={event => updatePersonal({ email: event.target.value })} placeholder={t('placeholders.email')} />
        </Field>
        <Field label={t('fields.phone')}>
          <Input className={inputClass} value={personal.phone} onChange={event => updatePersonal({ phone: event.target.value })} placeholder={t('placeholders.phone')} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('fields.location')}>
          <Input className={inputClass} value={personal.location} onChange={event => updatePersonal({ location: event.target.value })} placeholder={t('placeholders.location')} />
        </Field>
        <Field label={t('fields.website')}>
          <Input className={inputClass} value={personal.website || ''} onChange={event => updatePersonal({ website: event.target.value })} placeholder={t('placeholders.website')} />
        </Field>
        <Field label={t('fields.extraLink')}>
          <Input className={inputClass} value={personal.extraLink || ''} onChange={event => updatePersonal({ extraLink: event.target.value })} placeholder={t('placeholders.extraLink')} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('fields.linkedin')}>
          <Input className={inputClass} value={personal.linkedin || ''} onChange={event => updatePersonal({ linkedin: event.target.value })} placeholder={t('placeholders.linkedin')} />
        </Field>
        <Field label={t('fields.github')}>
          <Input className={inputClass} value={personal.github || ''} onChange={event => updatePersonal({ github: event.target.value })} placeholder={t('placeholders.github')} />
        </Field>
      </div>
    </ControlGroup>
  );
}

function SummarySection() {
  const { resume, updateSummary } = useResumeGeneratorStore();
  const { t } = useI18n();

  return (
    <ControlGroup title={t('sections.summary')} icon={AlignLeft} meta={t('meta.characters', { count: resume.summary.length })} defaultOpen>
      <Textarea
        className={cn(textareaClass, 'min-h-24 resize-none')}
        value={resume.summary}
        onChange={event => updateSummary(event.target.value)}
        placeholder={t('placeholders.summary')}
      />
    </ControlGroup>
  );
}

export const ACTION_VERB_CATEGORIES = [
  {
    name: 'Leadership',
    nameZh: '领导力',
    verbs: ['Led', 'Architected', 'Spearheaded', 'Directed', 'Orchestrated', 'Mentored'],
  },
  {
    name: 'Impact',
    nameZh: '成效与影响力',
    verbs: ['Optimized', 'Accelerated', 'Scaled', 'Reduced', 'Increased', 'Streamlined'],
  },
  {
    name: 'Development',
    nameZh: '研发与工程',
    verbs: ['Designed', 'Built', 'Automated', 'Refactored', 'Implemented', 'Deployed'],
  },
] as const;

export const XYZ_FORMULA_TEMPLATE = 'Accomplished [X] as measured by [Y], by doing [Z]';
export const XYZ_FORMULA_TEMPLATE_ZH = '通过做 [Z] 达成 [X]，以 [Y] 衡量';

export function ActionVerbsHelper() {
  const { t, locale } = useI18n();
  const [isOpen, setIsOpen] = React.useState(false);

  const copyToClipboard = async (text: string, verb?: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // ignore clipboard error in test/unsupported environments
    }

    if (verb) {
      toast.success(`Copied '${verb}' to clipboard`);
    } else {
      toast.success(t('editor.copiedToClipboard'), {
        description: text,
      });
    }
  };

  const formula = locale === 'zh-CN' ? XYZ_FORMULA_TEMPLATE_ZH : XYZ_FORMULA_TEMPLATE;

  return (
    <div className="mb-3 rounded-lg border border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50/30 p-2.5 transition">
      <button
        type="button"
        data-testid="action-verbs-toggle"
        onClick={() => setIsOpen(open => !open)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-800 transition hover:text-blue-600 focus:outline-none"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-amber-500" />
          <span>{t('editor.actionVerbs')}</span>
        </span>
        <ChevronDown className={cn('h-4 w-4 text-slate-500 transition-transform duration-200', isOpen && 'rotate-180')} />
      </button>

      {isOpen && (
        <div data-testid="action-verbs-content" className="mt-3 space-y-3 border-t border-slate-200/80 pt-2.5">
          <div className="rounded-md border border-blue-200 bg-blue-50/70 p-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold text-blue-900">
                  {t('editor.actionVerbsHint')}
                </p>
                <code className="block font-mono text-[11px] text-blue-700 select-all">
                  {formula}
                </code>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="copy-formula-btn"
                onClick={() => copyToClipboard(formula)}
                className="h-7 shrink-0 border-blue-300 bg-white px-2 text-xs text-blue-700 hover:bg-blue-50"
              >
                <Copy className="mr-1 h-3 w-3" />
                {t('editor.copyTemplate')}
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            {ACTION_VERB_CATEGORIES.map(category => (
              <div key={category.name} className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {locale === 'zh-CN' ? category.nameZh : category.name}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {category.verbs.map(verb => (
                    <button
                      key={verb}
                      type="button"
                      data-testid={`verb-chip-${verb.toLowerCase()}`}
                      onClick={() => copyToClipboard(verb, verb)}
                      className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-xs transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
                      title={t('common.copy')}
                    >
                      {verb}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ExperienceSection() {
  const { resume, addExperience, updateExperience, removeExperience, moveExperience } = useResumeGeneratorStore();
  const { t } = useI18n();
  const [collapsedIds, setCollapsedIds] = React.useState<Set<string>>(new Set());

  const allCollapsed = resume.experience.length > 0 && resume.experience.every(exp => collapsedIds.has(exp.id));

  const toggleExpandAll = () => {
    if (allCollapsed) {
      setCollapsedIds(new Set());
    } else {
      setCollapsedIds(new Set(resume.experience.map(exp => exp.id)));
    }
  };

  const toggleCollapse = (id: string) => {
    setCollapsedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <ControlGroup
      title={t('sections.experience')}
      icon={Briefcase}
      count={resume.experience.length}
      action={
        <div className="flex items-center gap-1.5">
          {resume.experience.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-slate-600 hover:text-slate-900"
              onClick={toggleExpandAll}
            >
              {allCollapsed ? t('common.expandAll') : t('common.collapseAll')}
            </Button>
          )}
          <AddButton onClick={addExperience} label={t('actions.add')} />
        </div>
      }
    >
      <ActionVerbsHelper />
      {resume.experience.map((experience, index) => {
        const isCollapsed = collapsedIds.has(experience.id);
        const summaryTitle = [experience.company, experience.role].filter(Boolean).join(' — ') || t('items.untitledRole');
        const dateRangePill = experience.current
          ? (experience.startDate ? `${experience.startDate} – ${t('document.present')}` : t('document.present'))
          : [experience.startDate, experience.endDate].filter(Boolean).join(' – ');

        return (
          <ExperienceItem
            key={experience.id}
            experience={experience}
            isCollapsed={isCollapsed}
            summaryTitle={summaryTitle}
            dateRangePill={dateRangePill}
            onToggleCollapse={() => toggleCollapse(experience.id)}
            onMoveUp={() => moveExperience(experience.id, 'up')}
            onMoveDown={() => moveExperience(experience.id, 'down')}
            canMoveUp={index > 0}
            canMoveDown={index < resume.experience.length - 1}
            onUpdate={updates => updateExperience(experience.id, updates)}
            onRemove={() => removeExperience(experience.id)}
          />
        );
      })}
      {resume.experience.length === 0 && <EmptyState label={t('empty.experience')} />}
    </ControlGroup>
  );
}

function ExperienceItem({
  experience,
  isCollapsed,
  summaryTitle,
  dateRangePill,
  onToggleCollapse,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  onUpdate,
  onRemove,
}: {
  experience: ResumeData['experience'][number];
  isCollapsed?: boolean;
  summaryTitle?: string;
  dateRangePill?: string;
  onToggleCollapse?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onUpdate: (updates: Partial<ResumeData['experience'][number]>) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();

  return (
    <ItemShell
      title={experience.role || t('items.untitledRole')}
      subtitle={experience.company || t('items.company')}
      summaryTitle={summaryTitle}
      pill={dateRangePill}
      isCollapsed={isCollapsed}
      onToggleCollapse={onToggleCollapse}
      onMoveUp={onMoveUp}
      onMoveDown={onMoveDown}
      canMoveUp={canMoveUp}
      canMoveDown={canMoveDown}
      onRemove={onRemove}
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('fields.role')}>
          <Input className={inputClass} value={experience.role} onChange={event => onUpdate({ role: event.target.value })} placeholder={t('placeholders.role')} />
        </Field>
        <Field label={t('fields.company')}>
          <Input className={inputClass} value={experience.company} onChange={event => onUpdate({ company: event.target.value })} placeholder={t('placeholders.company')} />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Field label={t('fields.start')}>
          <Input className={inputClass} value={experience.startDate} onChange={event => onUpdate({ startDate: event.target.value })} placeholder={t('placeholders.experienceStart')} />
        </Field>
        <Field label={t('fields.end')}>
          <Input
            className={inputClass}
            value={experience.endDate}
            onChange={event => onUpdate({ endDate: event.target.value })}
            placeholder={t('placeholders.experienceEnd')}
            disabled={experience.current}
          />
        </Field>
        <Field label={t('fields.location')}>
          <Input className={inputClass} value={experience.location || ''} onChange={event => onUpdate({ location: event.target.value })} placeholder={t('placeholders.experienceLocation')} />
        </Field>
      </div>
      <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={Boolean(experience.current)}
          onChange={event => onUpdate({ current: event.target.checked, endDate: event.target.checked ? '' : experience.endDate })}
          className="h-3.5 w-3.5 accent-blue-600"
        />
        {t('items.currentlyWorkingHere')}
      </label>
      <BulletList bullets={experience.bullets} onChange={bullets => onUpdate({ bullets })} placeholder={t('placeholders.bullet')} />
    </ItemShell>
  );
}

function EducationSection() {
  const { resume, addEducation, updateEducation, removeEducation, moveEducation } = useResumeGeneratorStore();
  const { t } = useI18n();
  const [collapsedIds, setCollapsedIds] = React.useState<Set<string>>(new Set());

  const allCollapsed = resume.education.length > 0 && resume.education.every(edu => collapsedIds.has(edu.id));

  const toggleExpandAll = () => {
    if (allCollapsed) {
      setCollapsedIds(new Set());
    } else {
      setCollapsedIds(new Set(resume.education.map(edu => edu.id)));
    }
  };

  const toggleCollapse = (id: string) => {
    setCollapsedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <ControlGroup
      title={t('sections.education')}
      icon={GraduationCap}
      count={resume.education.length}
      action={
        <div className="flex items-center gap-1.5">
          {resume.education.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-slate-600 hover:text-slate-900"
              onClick={toggleExpandAll}
            >
              {allCollapsed ? t('common.expandAll') : t('common.collapseAll')}
            </Button>
          )}
          <AddButton onClick={addEducation} label={t('actions.add')} />
        </div>
      }
    >
      {resume.education.map((education, index) => {
        const isCollapsed = collapsedIds.has(education.id);
        const degreeLabel = [education.degree, education.field].filter(Boolean).join(' · ');
        const summaryTitle = [education.school, degreeLabel || education.degree].filter(Boolean).join(' — ') || t('items.untitledSchool');
        const dateRangePill = [education.startDate, education.endDate].filter(Boolean).join(' – ');

        return (
          <ItemShell
            key={education.id}
            title={education.school || t('items.untitledSchool')}
            subtitle={degreeLabel || t('items.degree')}
            summaryTitle={summaryTitle}
            pill={dateRangePill}
            isCollapsed={isCollapsed}
            onToggleCollapse={() => toggleCollapse(education.id)}
            onMoveUp={() => moveEducation(education.id, 'up')}
            onMoveDown={() => moveEducation(education.id, 'down')}
            canMoveUp={index > 0}
            canMoveDown={index < resume.education.length - 1}
            onRemove={() => removeEducation(education.id)}
          >
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('fields.school')}>
                <Input className={inputClass} value={education.school} onChange={event => updateEducation(education.id, { school: event.target.value })} placeholder={t('placeholders.school')} />
              </Field>
              <Field label={t('fields.location')}>
                <Input className={inputClass} value={education.location || ''} onChange={event => updateEducation(education.id, { location: event.target.value })} placeholder={t('placeholders.educationLocation')} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('fields.degree')}>
                <Input className={inputClass} value={education.degree} onChange={event => updateEducation(education.id, { degree: event.target.value })} placeholder={t('placeholders.degree')} />
              </Field>
              <Field label={t('fields.field')}>
                <Input className={inputClass} value={education.field || ''} onChange={event => updateEducation(education.id, { field: event.target.value })} placeholder={t('placeholders.field')} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('fields.start')}>
                <Input className={inputClass} value={education.startDate || ''} onChange={event => updateEducation(education.id, { startDate: event.target.value })} placeholder={t('placeholders.educationStart')} />
              </Field>
              <Field label={t('fields.end')}>
                <Input className={inputClass} value={education.endDate || ''} onChange={event => updateEducation(education.id, { endDate: event.target.value })} placeholder={t('placeholders.educationEnd')} />
              </Field>
            </div>
          </ItemShell>
        );
      })}
      {resume.education.length === 0 && <EmptyState label={t('empty.education')} />}
    </ControlGroup>
  );
}

function SkillsSection() {
  const { resume, addSkill, updateSkill, removeSkill } = useResumeGeneratorStore();
  const { t } = useI18n();

  return (
    <ControlGroup title={t('sections.skills')} icon={Wrench} count={resume.skills.length} action={<AddButton onClick={addSkill} label={t('actions.add')} />}>
      {resume.skills.map(skill => (
        <ItemShell key={skill.id} title={skill.category || t('items.untitledCategory')} subtitle={t('items.skillsCount', { count: skill.items.length })} onRemove={() => removeSkill(skill.id)}>
          <Field label={t('fields.category')}>
            <Input className={inputClass} value={skill.category} onChange={event => updateSkill(skill.id, { category: event.target.value })} placeholder={t('placeholders.skillCategory')} />
          </Field>
          <Field label={t('fields.skills')}>
            <Input
              className={inputClass}
              value={skill.items.join(', ')}
              onChange={event => updateSkill(skill.id, { items: event.target.value.split(',').map(item => item.trim()).filter(Boolean) })}
              placeholder={t('placeholders.skillItems')}
            />
          </Field>
        </ItemShell>
      ))}
      {resume.skills.length === 0 && <EmptyState label={t('empty.skills')} />}
    </ControlGroup>
  );
}

function ProjectsSection() {
  const { resume, addProject, updateProject, removeProject, moveProject } = useResumeGeneratorStore();
  const { t } = useI18n();
  const [collapsedIds, setCollapsedIds] = React.useState<Set<string>>(new Set());

  const allCollapsed = resume.projects.length > 0 && resume.projects.every(project => collapsedIds.has(project.id));

  const toggleExpandAll = () => {
    if (allCollapsed) {
      setCollapsedIds(new Set());
    } else {
      setCollapsedIds(new Set(resume.projects.map(project => project.id)));
    }
  };

  const toggleCollapse = (id: string) => {
    setCollapsedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <ControlGroup
      title={t('sections.projects')}
      icon={FolderGit2}
      count={resume.projects.length}
      action={
        <div className="flex items-center gap-1.5">
          {resume.projects.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-slate-600 hover:text-slate-900"
              onClick={toggleExpandAll}
            >
              {allCollapsed ? t('common.expandAll') : t('common.collapseAll')}
            </Button>
          )}
          <AddButton onClick={addProject} label={t('actions.add')} />
        </div>
      }
    >
      {resume.projects.map((project, index) => {
        const isCollapsed = collapsedIds.has(project.id);
        const summaryTitle = project.name || t('items.untitledProject');

        return (
          <ItemShell
            key={project.id}
            title={project.name || t('items.untitledProject')}
            subtitle={project.url || t('items.project')}
            summaryTitle={summaryTitle}
            pill={project.url || undefined}
            isCollapsed={isCollapsed}
            onToggleCollapse={() => toggleCollapse(project.id)}
            onMoveUp={() => moveProject(project.id, 'up')}
            onMoveDown={() => moveProject(project.id, 'down')}
            canMoveUp={index > 0}
            canMoveDown={index < resume.projects.length - 1}
            onRemove={() => removeProject(project.id)}
          >
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('fields.name')}>
                <Input className={inputClass} value={project.name} onChange={event => updateProject(project.id, { name: event.target.value })} placeholder={t('placeholders.projectName')} />
              </Field>
              <Field label={t('fields.url')}>
                <Input className={inputClass} value={project.url || ''} onChange={event => updateProject(project.id, { url: event.target.value })} placeholder={t('placeholders.projectUrl')} />
              </Field>
            </div>
            <Field label={t('fields.description')}>
              <Input className={inputClass} value={project.description} onChange={event => updateProject(project.id, { description: event.target.value })} placeholder={t('placeholders.projectDescription')} />
            </Field>
            <BulletList bullets={project.bullets} onChange={bullets => updateProject(project.id, { bullets })} placeholder={t('placeholders.projectBullet')} />
          </ItemShell>
        );
      })}
      {resume.projects.length === 0 && <EmptyState label={t('empty.projects')} />}
    </ControlGroup>
  );
}

function BulletList({ bullets, onChange, placeholder }: { bullets: string[]; onChange: (bullets: string[]) => void; placeholder: string }) {
  const { t } = useI18n();

  return (
    <Field label={t('fields.bullets')}>
      <div className="space-y-1.5">
        {bullets.map((bullet, bulletIndex) => (
          <div key={bulletIndex} className="flex gap-1.5">
            <Input
              className={inputClass}
              value={bullet}
              onChange={event => {
                const nextBullets = [...bullets];
                nextBullets[bulletIndex] = event.target.value;
                onChange(nextBullets);
              }}
              placeholder={placeholder}
            />
            <Button size="icon" variant="ghost" title={t('actions.delete')} aria-label={t('actions.delete')} className="h-8 w-8 shrink-0 text-slate-500 hover:bg-rose-50 hover:text-rose-600" onClick={() => onChange(bullets.filter((_, index) => index !== bulletIndex))}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-blue-600 hover:bg-blue-100 hover:text-blue-700" onClick={() => onChange([...bullets, ''])}>
          <Plus className="h-3.5 w-3.5" />
          {t('actions.addBullet')}
        </Button>
      </div>
    </Field>
  );
}

export function DesignSection() {
  const { resume, setTemplate, updateDesign } = useResumeGeneratorStore();
  const { t } = useI18n();
  const { design } = resume;

  return (
    <>
      <ControlGroup title={t('sections.template')} icon={Layers} meta={t('meta.layoutSystem')} defaultOpen>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {resumeTemplates.map(template => {
            const isActive = resolveTemplateId(resume.templateId) === template.id;
            return (
              <TemplateSelectionCard key={template.id} template={template} isActive={isActive} onSelect={() => setTemplate(template.id)} />
            );
          })}
        </div>
      </ControlGroup>

      <ControlGroup title={t('sections.typography')} icon={FileText} meta={t('meta.voiceAndTexture')} defaultOpen>
        <SegmentedControl
          label={t('sections.typography')}
          options={typographyOptions.map(option => ({ id: option.id, label: t(option.labelKey), description: t(option.descriptionKey) }))}
          value={design.typography}
          onChange={typography => updateDesign({ typography })}
        />
      </ControlGroup>

      <ControlGroup title={t('sections.layout')} icon={SlidersHorizontal} meta={t('meta.densityAndPage')} defaultOpen>
        <Field label={t('fields.density')}>
          <SegmentedControl
            label={t('fields.density')}
            options={densityOptions.map(option => ({ id: option.id, label: t(option.labelKey), description: t(option.descriptionKey) }))}
            value={design.density}
            onChange={density => updateDesign({ density })}
          />
        </Field>
        <Field label={t('fields.page')}>
          <SegmentedControl
            label={t('fields.page')}
            options={pageSizeOptions.map(option => ({ id: option.id, label: t(option.labelKey), description: t(option.descriptionKey) }))}
            value={design.pageSize}
            onChange={pageSize => updateDesign({ pageSize })}
          />
        </Field>
      </ControlGroup>

      <ControlGroup title={t('sections.accent')} icon={Palette} meta={design.accentColor} defaultOpen>
        <div className="grid grid-cols-6 gap-2">
          {accentPaletteOptions.map(preset => {
            const isActive = preset.value.toLowerCase() === design.accentColor.toLowerCase();
            return (
              <button
                key={preset.value}
                type="button"
                title={t(preset.nameKey)}
                aria-label={t(preset.nameKey)}
                aria-pressed={isActive}
                onClick={() => updateDesign({ accentColor: preset.value })}
                className={cn('flex h-9 items-center justify-center rounded-md border bg-slate-50 transition', isActive ? 'border-blue-500 ring-2 ring-blue-500/30' : 'border-slate-200 hover:border-slate-300')}
              >
                <span className="h-5 w-5 rounded-full border border-slate-300 shadow-xs" style={{ backgroundColor: preset.value }} />
              </button>
            );
          })}
        </div>
        <CustomColorPicker
          value={design.accentColor}
          onChange={accentColor => updateDesign({ accentColor })}
        />
      </ControlGroup>
    </>
  );
}

export function CustomColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (hex: string) => void;
}) {
  const { t } = useI18n();
  const [hexInput, setHexInput] = React.useState(value);

  React.useEffect(() => {
    setHexInput(value);
  }, [value]);

  const handleHexChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.trim();
    if (val && !val.startsWith('#')) {
      val = `#${val}`;
    }
    setHexInput(val);
    if (isValidHexColor(val)) {
      onChange(val);
    }
  };

  const handleColorPickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setHexInput(val);
    if (isValidHexColor(val)) {
      onChange(val);
    }
  };

  const safePickerColor = isValidHexColor(value) ? value : '#2563eb';

  return (
    <div className="mt-3.5 flex items-center gap-3 border-t border-slate-200/70 pt-3" data-testid="custom-color-picker">
      <div className="flex items-center gap-2">
        <Label htmlFor="custom-accent-color-picker" className="cursor-pointer text-xs font-medium text-slate-600">
          {t('design.customColor')}
        </Label>
        <input
          id="custom-accent-color-picker"
          type="color"
          value={safePickerColor}
          onChange={handleColorPickerChange}
          aria-label={t('design.customColor')}
          className="h-8 w-8 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5 shadow-sm transition hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <div className="flex flex-1 items-center gap-1.5">
        <Input
          id="custom-accent-color-hex"
          type="text"
          value={hexInput}
          onChange={handleHexChange}
          placeholder="#2563eb"
          maxLength={7}
          aria-label={t('design.customColorHex')}
          className="h-8 font-mono text-xs uppercase"
        />
      </div>
    </div>
  );
}

export function TemplateSelectionCard({
  template,
  isActive,
  onSelect,
}: {
  template: (typeof resumeTemplates)[number];
  isActive: boolean;
  onSelect: () => void;
}) {
  const { t } = useI18n();

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isActive}
      className={cn(
        'group relative flex flex-col rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
        isActive
          ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500 shadow-sm'
          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50/80',
      )}
    >
      <div className={cn('mb-3 w-full overflow-hidden rounded-lg border bg-slate-100', isActive ? 'border-blue-200' : 'border-slate-200')}>
        <div className="aspect-[4/3] bg-white">
          <img
            src={template.preview.imagePath}
            alt={t(template.nameKey)}
            className="h-full w-full object-cover object-top transition duration-200 group-hover:scale-[1.02]"
            loading="lazy"
          />
        </div>
      </div>

      <div className="flex w-full flex-1 flex-col justify-between space-y-2.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold leading-tight text-slate-900">{t(template.nameKey)}</p>
            {isActive ? (
              <Badge variant="outline" className="shrink-0 border-blue-300 bg-blue-100 px-1.5 py-0.5 text-[10px] text-blue-700">
                <Check className="mr-0.5 h-3 w-3" />
                {t('common.current')}
              </Badge>
            ) : (
              <Badge variant="outline" className="shrink-0 border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-500">
                {t('common.select')}
              </Badge>
            )}
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{t(template.descriptionKey)}</p>
        </div>

        <div className="space-y-1.5 pt-1">
          <Badge variant="outline" className="border-blue-200 bg-blue-50/70 text-[10px] font-medium text-blue-700">
            {t(template.preview.layoutLabelKey)}
          </Badge>
          <div className="flex flex-wrap gap-1">
            {template.preview.tagKeys.map(tagKey => (
              <Badge key={`${template.id}-${tagKey}`} variant="outline" className="border-slate-200 bg-slate-50 text-[10px] text-slate-500">
                {t(tagKey)}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    </button>
  );
}

function VersionHistorySection() {
  const { versions, restoreVersion, deleteVersion, saveVersion } = useResumeGeneratorStore();
  const { t, locale } = useI18n();

  return (
    <ControlGroup
      title={t('sections.snapshots')}
      icon={History}
      count={versions.length}
      defaultOpen
      action={
        <Button size="sm" variant="outline" className={cn('h-7 px-2 text-xs', ghostButtonClass)} onClick={() => saveVersion(t('versionHistory.manualSaveLabel'))}>
          <Save className="h-3.5 w-3.5" />
          {t('actions.save')}
        </Button>
      }
    >
      {versions.length === 0 ? (
        <EmptyState label={t('versionHistory.noSavedSnapshots')} />
      ) : (
        <div className="space-y-2">
          {versions.map(version => (
            <div key={version.id} className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-700">{version.label}</p>
                <p className="text-[11px] text-slate-500">{formatLocaleDateTime(version.createdAt, locale)}</p>
              </div>
              <Button size="icon" variant="ghost" title={t('actions.restore')} aria-label={t('actions.restore')} className="h-8 w-8 text-slate-500 hover:bg-blue-100 hover:text-blue-600" onClick={() => restoreVersion(version)}>
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" title={t('actions.delete')} aria-label={t('actions.delete')} className="h-8 w-8 text-slate-500 hover:bg-rose-50 hover:text-rose-600" onClick={() => deleteVersion(version.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </ControlGroup>
  );
}
