-- HackStage Brand Copilot — initial schema (owner: P1)
-- STRUCTURE ONLY. Fill in at 10:30 (Prompt 2). Region: EU (Frankfurt).
-- Conventions: snake_case columns, uuid PKs, every tenant table has agency_id.

-- 0. Extensions
-- create extension if not exists vector with schema extensions;

-- 1. agencies          (id, slug, name, logo_url, primary_color, created_at)
-- 2. creators          (id, agency_id, handle, full_name, niche, tone, followers, avg_views,
--                       engagement_rate, rate_eur, audience_clusters text[], bio_summary,
--                       brand_safety_score, avatar_url, embedding extensions.vector(768))
--                       + HNSW index (vector_cosine_ops)
-- 3. creator_overlaps  (agency_id, creator_a_id, creator_b_id, overlap_pct 0..1)  a < b
-- 4. campaigns         (id, agency_id, brand_name, brand_url, budget_eur, status, brief_json,
--                       risk_json, match_summary_json, pitch_slug, created_at, updated_at)
--                       status: draft → sent_to_brand → approved_by_brand → sent_to_creators → completed
-- 5. campaign_creators (id, campaign_id, creator_id, allocated_fee_eur, unique_reach_est,
--                       concepts_json, offer_status)
-- 6. deliverables      (id, campaign_id, creator_id, video_url, duration_sec, status,
--                       audit_json, brand_feedback, created_at, updated_at)

-- 7. RPCs: match_creators(p_agency_id, p_query_embedding, p_match_count, p_max_rate)  → P3
--          reset_demo()                                                              → shell
-- 8. Realtime: alter publication supabase_realtime add table deliverables, campaigns;
-- 9. RLS: enabled everywhere; anon SELECT only; server routes use service role.
-- 10. Storage buckets: briefs (pdf), deliverables-video (mp4/mov, 30 MB), voiceovers (mp3)
