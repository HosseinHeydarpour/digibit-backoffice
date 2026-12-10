import { Meta, StoryObj } from '@storybook/angular';

import type { BlogRelatedPost } from '../models/blog.model';

import { BlogRelatedPosts } from './blog-related-posts';

const SUGGESTIONS: BlogRelatedPost[] = [
  {
    id: 'p6',
    title: 'راهنمای انتخاب لپ‌تاپ مناسب',
    slug: 'laptop-guide',
    status: 'published',
  },
  {
    id: 'p7',
    title: 'چطور باتری لپ‌تاپ را بیشتر عمر بدهیم؟',
    slug: 'battery-life',
    status: 'published',
  },
  {
    id: 'p8',
    title: 'مقایسهٔ هدفون‌های بی‌سیم بازار',
    slug: 'wireless-headphones',
    status: 'draft',
  },
];

const SELECTED: BlogRelatedPost[] = [
  {
    id: 'p2',
    title: 'هفت اشتباه رایج در نگهداری باتری',
    slug: 'battery-mistakes',
    status: 'published',
  },
  {
    id: 'p3',
    title: 'پیش‌نمایش گوشی‌های تاشو',
    slug: 'foldable-preview',
    status: 'draft',
  },
];

const MAX_SELECTED: BlogRelatedPost[] = [
  ...SELECTED,
  ...SUGGESTIONS,
  {
    id: 'p9',
    title: 'راهنمای خرید ساعت هوشمند',
    slug: 'smartwatch-guide',
    status: 'published',
  },
];

const meta: Meta<BlogRelatedPosts> = {
  title: 'Features/Blog/RelatedPosts',
  component: BlogRelatedPosts,
  tags: ['autodocs'],
  args: {
    selected: SELECTED,
    suggestions: SUGGESTIONS,
  },
  parameters: {
    docs: {
      description: {
        component: [
          'The curated related-posts control (BO-L14). The parent owns the search,',
          'the selected list and `relatedPostIds`; this component picks one article,',
          'renders the ordered list and emits move/remove intents. The order on screen',
          'is the display order the API stores.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<BlogRelatedPosts>;

/** Two related articles, with the picker ready for the next one. */
export const Default: Story = {};

/** A new article with no related links yet. */
export const Empty: Story = {
  args: { selected: [] },
};

/** The sixth slot: the picker is disabled until one is removed. */
export const Max: Story = {
  args: { selected: MAX_SELECTED },
};
