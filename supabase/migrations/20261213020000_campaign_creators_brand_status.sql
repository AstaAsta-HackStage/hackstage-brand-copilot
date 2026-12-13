-- The brand's decision on each proposed creator (owner: P2). The brand takes it on the pitch while the campaign
-- is sent_to_brand; only approved creators get the offer when the campaign is sent to the creators.
-- Additive: existing rows and code keep working, every row starts as 'pending'.
alter table public.campaign_creators
  add column if not exists brand_status text not null default 'pending'
    check (brand_status in ('pending', 'approved', 'rejected'));
