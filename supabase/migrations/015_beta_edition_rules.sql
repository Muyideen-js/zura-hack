-- Beta Edition: rules, FAQ and the X demo post. Editable afterwards in the console (Setup).

update public.hackathons set
  prize_pool = coalesce(prize_pool, '$1,000'),
  submission_fields = '{"tagline":"required","description":"required","repo":"required","video":"off","demo":"optional","x_post":"required"}'::jsonb,
  video_max_minutes = 2,
  x_hashtag = 'zurahack',
  x_handle = 'zura_hack',
  submission_note = 'Post your demo video on X with #zurahack and tag @zura_hack, then paste the post link in your workspace. Keep the post and your code repository public until winners are announced.',
  rules = $rules$
Build solo or in a team of up to 4. Each person can only be on one team.
All project code must be written during the hackathon. Planning, research and design before kickoff are fine.
Open-source libraries, frameworks, public APIs and AI tools are allowed. Credit what you used in your write-up.
One project per team. Projects built before the hackathon, or copied from someone else, will be disqualified.
Your demo video must be posted on X with #zurahack and tag @zura_hack. Keep it to 2 minutes or less.
Your code repository must be public so judges can open it.
Submit from your workspace before submissions close. You can edit until the deadline; nothing can be changed after it.
Projects are scored on Impact, Execution, Design and Pitch, weighted equally. The judges' decisions are final.
Follow the code of conduct. Harassment, cheating or abuse gets you removed from the event.
$rules$,
  faqs = $faq$[
    {"q": "Who can join?", "a": "Anyone who builds: developers, designers and product people. Beginners are welcome."},
    {"q": "Does it cost anything?", "a": "No. Zura Hack: Beta Edition is free and fully online."},
    {"q": "Do I need a team?", "a": "No. Build solo, bring a team of up to 4, or join an open team from your workspace after you register."},
    {"q": "What should I build?", "a": "Anything meaningful. There's one track, Open Build, so surprise us."},
    {"q": "How do I submit?", "a": "Open your workspace, fill in your project, paste the link to your demo post on X and press Submit. You can keep editing until the deadline."},
    {"q": "Why does the demo go on X?", "a": "So the community can see what everyone built. The post must be public, include #zurahack and tag @zura_hack. The site checks this when you submit."},
    {"q": "When are winners announced?", "a": "After judging. Every participant gets an email, and the winners appear on this page."}
  ]$faq$::jsonb,
  updated_at = now()
where slug = 'beta-edition';

select jsonb_build_object('rules', length(rules), 'faqs', jsonb_array_length(faqs), 'fields', submission_fields)
from public.hackathons where slug = 'beta-edition';
