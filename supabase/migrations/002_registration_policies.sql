-- Allow the public registration form to save explicit newsletter consent.
-- Run this after 001_hackathon_platform.sql.

drop policy if exists "Anyone can subscribe to the newsletter" on public.newsletter_subscribers;

create policy "Anyone can subscribe to the newsletter"
  on public.newsletter_subscribers for insert with check (true);
