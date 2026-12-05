import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { RetryableError } from "@/components/shared";

export default function ReviewRedirect() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!id) {
        setError("Missing review id");
        return;
      }

      const { data, error: fetchError } = await supabase
        .from("project_reviews")
        .select("id, artist_id")
        .eq("id", id)
        .maybeSingle();

      if (cancelled) return;

      if (fetchError || !data?.artist_id) {
        setError("Review not found");
        return;
      }

      navigate(`/artist/${data.artist_id}?tab=about&review=${data.id}`, { replace: true });
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  if (error) {
    return (
      <main className="min-h-[60vh] flex items-center justify-center px-6">
        <RetryableError
          title="We couldn't open that review"
          description={
            error === "Missing review id"
              ? "This link is missing the review it points to. Open the artist's profile and find the review there."
              : "This review may have been removed, or the link was copied incompletely. Browse artists to find their reviews."
          }
          retryLabel="Browse artists"
          onRetry={() => navigate("/explore-artists")}
        />
      </main>
    );
  }

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-6">
      <section className="text-center" role="status" aria-live="polite">
        <h1 className="text-lg font-semibold text-foreground">Opening review…</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Taking you to the artist's profile.
        </p>
      </section>
    </main>
  );
}
