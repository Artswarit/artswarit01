import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface Review {
  id: string;
  content: string;
  author: string;
  role: string;
  rating: number;
  created_at: string;
  avatarUrl?: string | null;
}

/**
 * Strip emoji and other pictographs from review copy.
 *
 * Reviews are free text, so people put emoji in them ("highly recommend ⭐").
 * On the marketing page that sits next to a rendered star rating and reads as
 * a broken duplicate of it, and emoji render differently on every platform.
 * The rating is already shown as stars, so the glyphs add nothing.
 */
const stripEmoji = (s: string): string =>
  s
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

// Fallback Testimonials (shown if database is empty or lacks quality reviews)
export const fallbackTestimonials = [{
  id: "fallback-1",
  content: "Artswarit helped me showcase my music to a broader audience and connect with clients I never thought possible.",
  author: "Rahul Kulkarni",
  role: "Lead Guitarist",
  rating: 5,
  created_at: new Date().toISOString()
}, {
  id: "fallback-2",
  content: "As a writer, I was struggling to monetize my work. Artswarit provided the perfect platform to share and earn from my passion.",
  author: "Ananya Reddy",
  role: "Creative Writer",
  rating: 5,
  created_at: new Date().toISOString()
}, {
  id: "fallback-3",
  content: "The verification badge gave my profile the credibility it needed. Now clients trust my work before even hearing it.",
  author: "Vikram Singh",
  role: "Music Producer",
  rating: 5,
  created_at: new Date().toISOString()
}];

export const usePlatformReviews = (limit: number = 3) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      // Fetch high-rated project reviews joined with client profiles
      const { data, error } = await supabase
        .from('project_reviews')
        .select(`
          id,
          review_text,
          rating,
          created_at,
          client:client_id (
            full_name,
            role,
            avatar_url
          )
        `)
        .gte('rating', 4) // Only positive reviews
        .order('created_at', { ascending: false })
        // Enough rows to dedupe from without pulling the whole table.
        .limit(Math.max(limit * 20, 60));

      if (error) throw error;

      // Filter for quality reviews: exclude anonymous/short/test content
      const qualityReviews = (data || []).filter((r: any) => {
        const name = r.client?.full_name?.toLowerCase() || '';
        const content = r.review_text?.toLowerCase() || '';
        return (
          name &&
          !name.includes('anonymous') &&
          !name.includes('test') &&
          content.length > 20 &&
          !content.includes('test')
        );
      });

      /*
       * Dedupe before slicing.
       *
       * project_reviews has one row per PROJECT, so a client who worked on
       * several projects leaves several rows — often with the same sentence
       * pasted into each. Taking the newest N straight off the query put the
       * same person, with the same words, in two or three cards side by side
       * on the homepage. Keep one testimonial per author, and never repeat
       * the same text even if two different people wrote it.
       */
      const seenAuthor = new Set<string>();
      const seenContent = new Set<string>();
      const unique = qualityReviews.filter((r: any) => {
        const author = (r.client?.full_name || '').trim().toLowerCase();
        const body = stripEmoji(r.review_text || '').toLowerCase().replace(/\W+/g, ' ').trim();
        if (seenAuthor.has(author) || seenContent.has(body)) return false;
        seenAuthor.add(author);
        seenContent.add(body);
        return true;
      });

      const formattedReviews: Review[] = unique.slice(0, limit).map((r: any) => ({
        id: r.id,
        content: stripEmoji(r.review_text || ''),
        author: r.client?.full_name || 'Verified User',
        role: r.client?.role || 'Creative Professional',
        rating: r.rating,
        created_at: r.created_at,
        avatarUrl: r.client?.avatar_url ?? null
      }));

      setReviews(formattedReviews.length > 0 ? formattedReviews : fallbackTestimonials);
    } catch (err) {
      console.error('Error fetching platform reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [limit]);

  return { reviews, loading, refresh: fetchReviews };
};
