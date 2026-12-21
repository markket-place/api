import { openRouterChatCompletion, parseJsonFromModelText } from './openrouter';

type StarterPageTemplate = {
  title: string;
  slug: 'home' | 'newsletter' | 'about';
  seo: {
    metaTitle: string;
    metaDescription: string;
  };
  content?: any[];
};

type StarterArticleTemplate = {
  title: string;
  slug: string;
  seo: {
    metaTitle: string;
    metaDescription: string;
  };
  content?: any[];
};

type StarterOwnerEmailTemplate = {
  subject: string;
  introLine: string;
  adviceLine: string;
};

type GenerateStarterPagesInput = {
  storeName: string;
  storeSlug: string;
  storeDescription?: string;
  seed?: string;
  voice?: string;
  categories?: string[];
};

export function normalizeCategoryList(raw: unknown): string[] {
  const items = Array.isArray(raw) ? raw : String(raw ?? '').split(',');
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of items) {
    const name = String(item ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= 20) break;
  }

  return out;
}

type GenerateStarterPagesResult = {
  pages: StarterPageTemplate[];
  article: StarterArticleTemplate;
  ownerEmail: StarterOwnerEmailTemplate;
  source: 'openrouter' | 'fallback';
  model: string | null;
  warning?: string;
};

const OPEN_ROUTER_MODEL_DEFAULT = 'openai/gpt-4o-mini';
const PAGE_ORDER: Array<'home' | 'newsletter' | 'about'> = ['home', 'newsletter', 'about'];

function clampText(value: unknown, fallback: string, maxLength = 220): string {
  const text = String(value || '').trim();
  if (!text) return fallback;
  return text.slice(0, maxLength);
}

function toParagraphBlock(text: string) {
  return {
    type: 'paragraph',
    children: [{ type: 'text', text }],
  };
}

function toHeadingBlock(text: string) {
  return {
    type: 'heading',
    level: 1,
    children: [{ type: 'text', text }],
  };
}

function fallbackStarterPages(storeName: string): StarterPageTemplate[] {
  return [
    {
      title: 'Homepage',
      slug: 'home',
      content: [
        toHeadingBlock(`${storeName}`),
        toParagraphBlock(`${storeName} homepage`),
        toParagraphBlock('coming soon.'),
      ],
      seo: {
        metaTitle: `${storeName} Home`,
        metaDescription: `Explore ${storeName} on markket.`,
      },
    },
    {
      title: `${storeName} Newsletter`,
      slug: 'newsletter',
      content: [
        toHeadingBlock('Stay close to the story'),
        toParagraphBlock(`Sign up for useful updates, new ideas, and occasional highlights from ${storeName}.`),
      ],
      seo: {
        metaTitle: `${storeName} Newsletter`,
        metaDescription: `Subscribe to ${storeName} for clear updates, practical ideas, and occasional highlights.`,
      },
    },
    {
      title: `About ${storeName}`,
      slug: 'about',
      content: [
        toHeadingBlock(`About ${storeName}`),
        toParagraphBlock(` coming soon.`),
      ],
      seo: {
        metaTitle: `About ${storeName}`,
        metaDescription: `a markket storefront .`,
      },
    },
  ];
}

function fallbackStarterArticle(storeName: string, storeSlug: string): StarterArticleTemplate {
  return {
    title: `${storeName} blog`,
    slug: `welcome`,
    content: [
      toHeadingBlock(`Hello from ${storeName}`),
      toParagraphBlock(`Blog coming soon.`),
    ],
    seo: {
      metaTitle: `${storeName} blog`,
      metaDescription: `Meet ${storeName} and our initiatives.`,
    },
  };
}

function fallbackOwnerEmail(storeName: string): StarterOwnerEmailTemplate {
  return {
    subject: `Congrats on your new store: ${storeName}`,
    introLine: 'Your space is live. Start by editing your homepage and adding some pictures.',
    adviceLine: 'Keep it simple, and publish small improvements regularly.',
  };
}

function summarizeDomainSignals(input: GenerateStarterPagesInput): string {
  const description = String(input.storeDescription || '').replace(/\s+/g, ' ').trim();
  const seed = String(input.seed || '').replace(/\s+/g, ' ').trim();
  const combined = `${input.storeName} ${input.storeSlug} ${description} ${seed}`.toLowerCase();

  const domainMap: Array<{ label: string; keywords: string[] }> = [
    { label: 'food-and-recipes', keywords: ['recipe', 'recipes', 'kitchen', 'cooking', 'food', 'chef', 'meal'] },
    { label: 'coaching-and-education', keywords: ['coach', 'coaching', 'mentor', 'course', 'learn', 'teaching', 'training'] },
    { label: 'pets-and-animal-care', keywords: ['dog', 'cat', 'pet', 'veterinary', 'grooming', 'animal'] },
    { label: 'creative-portfolio', keywords: ['studio', 'design', 'photography', 'artist', 'portfolio', 'creative'] },
    { label: 'community-and-events', keywords: ['community', 'event', 'workshop', 'club', 'meetup'] },
    { label: 'commerce-and-products', keywords: ['shop', 'store', 'product', 'catalog', 'buy', 'sale', 'ecommerce'] },
  ];

  const inferred = domainMap
    .filter((entry) => entry.keywords.some((keyword) => combined.includes(keyword)))
    .map((entry) => entry.label)
    .slice(0, 2);

  const hints = inferred.length > 0 ? inferred.join(', ') : 'general website or service';
  const descriptionSnippet = description ? `Store description: ${description.slice(0, 500)}` : 'Store description: none provided';

  return `${descriptionSnippet}. Inferred domain hints: ${hints}.`;
}

function normalizeParagraphs(paragraphs: unknown, fallback: string[]): string[] {
  if (!Array.isArray(paragraphs)) {
    return fallback;
  }

  const normalized = paragraphs
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .slice(0, 3);

  return normalized.length > 0 ? normalized : fallback;
}

function normalizeAiPages(input: unknown, storeName: string): StarterPageTemplate[] {
  const defaults = fallbackStarterPages(storeName);
  const bySlug = new Map<string, StarterPageTemplate>(defaults.map((page) => [page.slug, page]));
  const arrayInput = Array.isArray(input)
    ? input
    : (Array.isArray((input as any)?.pages) ? (input as any).pages : []);

  const rawBySlug = new Map<string, any>();
  for (const item of arrayInput) {
    const slug = String(item?.slug || '').trim().toLowerCase();
    if (PAGE_ORDER.includes(slug as any)) {
      rawBySlug.set(slug, item);
    }
  }

  return PAGE_ORDER.map((slug) => {
    const defaultPage = bySlug.get(slug)!;
    const rawPage = rawBySlug.get(slug) || {};

    const title = clampText(rawPage?.title, defaultPage.title, 90);
    const seoDescription = clampText(rawPage?.seoDescription, defaultPage.seo.metaDescription, 160);
    const heading = clampText(rawPage?.heading, title, 120);
    const defaultParagraphs = (defaultPage.content || [])
      .filter((block: any) => block?.type === 'paragraph')
      .map((block: any) => String(block?.children?.[0]?.text || '').trim())
      .filter(Boolean);
    const paragraphs = normalizeParagraphs(rawPage?.paragraphs, defaultParagraphs);

    return {
      title,
      slug,
      content: [toHeadingBlock(heading), ...paragraphs.map(toParagraphBlock)],
      seo: {
        metaTitle: clampText(rawPage?.seoTitle, `${storeName} ${title}`, 70),
        metaDescription: seoDescription,
      },
    };
  });
}

function normalizeAiArticle(input: unknown, storeName: string, storeSlug: string): StarterArticleTemplate {
  const fallback = fallbackStarterArticle(storeName, storeSlug);
  const rawArticle = input && typeof input === 'object' && !Array.isArray(input)
    ? ((input as any).article || input)
    : {};

  const title = clampText(rawArticle?.title, fallback.title, 110);
  const heading = clampText(rawArticle?.heading, title, 120);
  const defaultParagraphs = (fallback.content || [])
    .filter((block: any) => block?.type === 'paragraph')
    .map((block: any) => String(block?.children?.[0]?.text || '').trim())
    .filter(Boolean);
  const paragraphs = normalizeParagraphs(rawArticle?.paragraphs, defaultParagraphs);

  return {
    title,
    slug: clampText(rawArticle?.slug, fallback.slug, 120).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || fallback.slug,
    content: [toHeadingBlock(heading), ...paragraphs.map(toParagraphBlock)],
    seo: {
      metaTitle: clampText(rawArticle?.seoTitle, fallback.seo.metaTitle, 70),
      metaDescription: clampText(rawArticle?.seoDescription, fallback.seo.metaDescription, 160),
    },
  };
}

function buildPrompt(input: GenerateStarterPagesInput): string {
  const seedLine = input.seed?.trim() ? `Seed guidance: ${input.seed.trim()}` : 'Seed guidance: none';
  const voiceLine = input.voice?.trim() ? input.voice.trim() : 'Markket voice: modern, thoughtful, independent, useful, concise, effective.';
  const domainLine = summarizeDomainSignals(input);
  const categories = normalizeCategoryList(input.categories);
  const categoriesLine = categories.length > 0 ? `Categories: ${categories.join(',')}` : null;

  return [
    'You are writing concise launch content for a new project in the markkët CMS',
    `Store name: ${input.storeName}`,
    `Store slug: ${input.storeSlug}`,
    domainLine,
    ...(categoriesLine ? [categoriesLine] : []),
    `Voice: ${voiceLine}`,
    seedLine,
    'Return valid JSON only as one object with this exact shape:',
    '{"pages":[{"slug":"home|newsletter|about","title":"","heading":"","paragraphs":["",""],"seoTitle":"","seoDescription":""}],"article":{"slug":"first-note-store-slug","title":"","heading":"","paragraphs":["",""],"seoTitle":"","seoDescription":""}}',
    'Constraints:',
    '- Adapt copy to the domain indicated by name, slug, description, and seed.',
    '- Do not assume this is an online shop unless the context clearly indicates commerce.',
    '- No markdown, no HTML, no emojis.',
    '- Include exactly 3 pages in this order: home, newsletter, about.',
    '- Include exactly 1 article that feels like a first post or launch note.',
    '- Each paragraph should be brief.',
    '- Keep SEO title and description following best practices.',
  ].join('\n');
}

export async function generateStarterPagesWithVoice(input: GenerateStarterPagesInput): Promise<GenerateStarterPagesResult> {
  const storeName = String(input.storeName || '').trim() || 'My Store';
  const storeSlug = String(input.storeSlug || '').trim() || 'my-store';
  const model = String(process.env.OPEN_ROUTER_MODEL || OPEN_ROUTER_MODEL_DEFAULT).trim() || OPEN_ROUTER_MODEL_DEFAULT;

  try {
    const completion = await openRouterChatCompletion({
      model,
      temperature: 0.9,
      maxTokens: 1000,
      messages: [
        {
          role: 'system',
          content: 'You are a brand copywriter. Return only strict JSON that matches the requested schema.',
        },
        {
          role: 'user',
          content: buildPrompt({
            storeName,
            storeSlug,
            storeDescription: input.storeDescription,
            seed: input.seed,
            voice: input.voice,
            categories: input.categories,
          }),
        },
      ],
    });

    if (!completion.ok) {
      throw new Error(completion.reason || 'OpenRouter generation unavailable');
    }

    const parsed = parseJsonFromModelText(completion.content);
    const parsedArray = Array.isArray(parsed)
      ? parsed
      : (Array.isArray((parsed as any)?.pages) ? (parsed as any).pages : null);

    if (!parsed && !parsedArray) {
      throw new Error('OpenRouter response did not contain valid JSON.');
    }

    return {
      pages: normalizeAiPages(parsedArray || parsed, storeName),
      article: normalizeAiArticle(parsed, storeName, storeSlug),
      ownerEmail: fallbackOwnerEmail(storeName),
      source: 'openrouter',
      model: completion.model,
    };
  } catch (error: any) {
    return {
      pages: fallbackStarterPages(storeName),
      article: fallbackStarterArticle(storeName, storeSlug),
      ownerEmail: fallbackOwnerEmail(storeName),
      source: 'fallback',
      model,
      warning: error?.message || 'OpenRouter generation failed; using fallback templates.',
    };
  }
}
