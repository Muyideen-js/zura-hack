-- Email redesign around the zura. logo (header image with text fallback, lime full stop).
-- Same inputs as before, so every email (welcome, team, submitted, reminder, judge,
-- results, and the sign-up / sign-in templates) picks it up.

create or replace function public.email_html(p jsonb)
returns text language plpgsql immutable as $$
declare
  f_sans text := '-apple-system,BlinkMacSystemFont,''Segoe UI'',Helvetica,Arial,sans-serif';
  f_mono text := 'SFMono-Regular,Menlo,Consolas,''Courier New'',monospace';
  ink text := '#0b0b0b';
  body text := '';
  x jsonb;
  n integer;
  pad text := 'padding-left:44px;padding-right:44px;';
begin
  -- Community invite: first thing after the intro
  if coalesce(p ->> 'community_url', '') <> '' then
    -- full card width, edge to edge
    body := body || '<tr><td style="padding-top:30px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d4ff3d;border-collapse:collapse;"><tr><td class="px" style="padding:28px 44px 30px;">'
      || '<div style="font:700 10px/1.4 ' || f_mono || ';letter-spacing:1.6px;text-transform:uppercase;color:' || ink || ';">Do this first</div>'
      || '<div style="font:800 21px/1.25 ' || f_sans || ';letter-spacing:-0.4px;color:' || ink || ';padding-top:8px;">Join the WhatsApp community</div>'
      || '<div style="font:400 15px/1.55 ' || f_sans || ';color:#2a2d12;padding-top:6px;">' || public.h(coalesce(nullif(p ->> 'community_text', ''), 'Announcements, team matching and help from the organizers all happen here. Join now so you don''t miss anything.')) || '</div>'
      || '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:18px;"><tr><td style="background:' || ink || ';">'
      || '<a href="' || public.h(p ->> 'community_url') || '" style="display:inline-block;padding:14px 22px;font:700 15px/1 ' || f_sans || ';color:#ffffff;text-decoration:none;">Join on WhatsApp&nbsp;&nbsp;<span style="color:#d4ff3d;">&#8599;</span></a></td></tr></table>'
      || '<div style="padding-top:12px;font:400 12px/1.5 ' || f_sans || ';color:#2a2d12;">Or open <a href="' || public.h(p ->> 'community_url') || '" style="color:' || ink || ';word-break:break-all;">' || public.h(p ->> 'community_url') || '</a></div>'
      || '</td></tr></table></td></tr>';
  end if;

  -- Details: a quiet spec sheet
  if jsonb_array_length(coalesce(p -> 'rows', '[]')) > 0 then
    body := body || '<tr><td class="px" style="' || pad || 'padding-top:28px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid ' || ink || ';">';
    for x in select * from jsonb_array_elements(p -> 'rows') loop
      body := body || '<tr><td style="padding:14px 0;border-bottom:1px solid #e7e6df;font:600 10px/1.5 ' || f_mono || ';letter-spacing:1.4px;text-transform:uppercase;color:#8b8a84;width:40%;vertical-align:top;">' || public.h(x ->> 0)
        || '</td><td style="padding:12px 0;border-bottom:1px solid #e7e6df;font:600 15px/1.45 ' || f_sans || ';color:' || ink || ';text-align:right;">' || public.h(x ->> 1) || '</td></tr>';
    end loop;
    body := body || '</table></td></tr>';
  end if;

  -- Numbered steps
  if jsonb_array_length(coalesce(p -> 'steps', '[]')) > 0 then
    body := body || '<tr><td class="px" style="' || pad || 'padding-top:30px;"><div style="font:700 10px/1.4 ' || f_mono || ';letter-spacing:1.6px;text-transform:uppercase;color:#8b8a84;padding-bottom:14px;">What to do next</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">';
    n := 0;
    for x in select * from jsonb_array_elements(p -> 'steps') loop
      n := n + 1;
      body := body || '<tr><td style="width:46px;padding:0 0 18px;vertical-align:top;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:' || ink || ';color:#d4ff3d;font:700 11px/30px ' || f_mono || ';">'
        || lpad(n::text, 2, '0') || '</div></td><td style="padding:3px 0 18px;vertical-align:top;"><div style="font:700 16px/1.3 ' || f_sans || ';color:' || ink || ';">' || public.h(x ->> 0)
        || '</div><div style="font:400 14px/1.55 ' || f_sans || ';color:#5d5c57;padding-top:3px;">' || public.h(x ->> 1) || '</div></td></tr>';
    end loop;
    body := body || '</table></td></tr>';
  end if;

  -- Highlighted items (winners)
  if jsonb_array_length(coalesce(p -> 'items', '[]')) > 0 then
    body := body || '<tr><td class="px" style="' || pad || 'padding-top:28px;">';
    n := 0;
    for x in select * from jsonb_array_elements(p -> 'items') loop
      body := body || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:10px;background:' || case when n = 0 then ink else '#f6f5f0' end || ';"><tr><td style="padding:20px 22px;">'
        || '<div style="font:700 10px/1.4 ' || f_mono || ';letter-spacing:1.4px;text-transform:uppercase;color:' || case when n = 0 then '#d4ff3d' else '#8b8a84' end || ';">' || public.h(x ->> 'label') || '</div>'
        || '<div style="font:800 21px/1.25 ' || f_sans || ';letter-spacing:-0.4px;color:' || case when n = 0 then '#ffffff' else ink end || ';padding-top:6px;">' || public.h(x ->> 'title') || '</div>'
        || case when coalesce(x ->> 'sub', '') <> '' then '<div style="font:400 14px/1.5 ' || f_sans || ';color:' || case when n = 0 then '#bdbcb6' else '#5d5c57' end || ';padding-top:4px;">' || public.h(x ->> 'sub') || '</div>' else '' end
        || '</td></tr></table>';
      n := n + 1;
    end loop;
    body := body || '</td></tr>';
  end if;

  -- Quotes (judge feedback)
  if jsonb_array_length(coalesce(p -> 'quotes', '[]')) > 0 then
    body := body || '<tr><td class="px" style="' || pad || 'padding-top:28px;"><div style="font:700 10px/1.4 ' || f_mono || ';letter-spacing:1.6px;text-transform:uppercase;color:#8b8a84;padding-bottom:12px;">Feedback from the judges</div>';
    for x in select * from jsonb_array_elements(p -> 'quotes') loop
      body := body || '<div style="border-left:3px solid #d4ff3d;background:#f6f5f0;padding:15px 18px;margin-bottom:10px;font:400 15px/1.6 ' || f_sans || ';color:#2b2b29;">' || replace(public.h(x #>> '{}'), E'\n', '<br>') || '</div>';
    end loop;
    body := body || '</td></tr>';
  end if;

  -- Call to action
  if coalesce(p ->> 'cta_url', '') <> '' then
    body := body || '<tr><td class="px" style="' || pad || 'padding-top:34px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:' || ink || ';">'
      || '<a href="' || public.h(p ->> 'cta_url') || '" style="display:inline-block;padding:18px 30px;font:700 16px/1 ' || f_sans || ';color:#ffffff;text-decoration:none;">'
      || public.h(p ->> 'cta_label') || '&nbsp;&nbsp;<span style="color:#d4ff3d;">&rarr;</span></a></td></tr></table>'
      || '<div style="padding-top:14px;font:400 12px/1.5 ' || f_sans || ';color:#8b8a84;">Button not working? Open <a href="' || public.h(p ->> 'cta_url') || '" style="color:#5d5c57;word-break:break-all;">'
      || public.h(p ->> 'cta_url') || '</a></div></td></tr>';
  end if;

  if coalesce(p ->> 'outro', '') <> '' then
    body := body || '<tr><td class="px" style="' || pad || 'padding-top:26px;font:400 15px/1.6 ' || f_sans || ';color:#3d3d3a;">' || public.h(p ->> 'outro') || '</td></tr>';
  end if;

  -- Sign-off
  body := body || '<tr><td class="px" style="' || pad || 'padding-top:30px;"><div style="border-top:1px solid #e7e6df;padding-top:20px;font:400 14px/1.6 ' || f_sans || ';color:#5d5c57;">'
    || 'The Zura Hack team<br><span style="color:#8b8a84;">Questions? Just reply. It comes straight to us.</span></div></td></tr>';

  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    || '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>' || public.h(p ->> 'subject') || '</title>'
    || '<style>@media (max-width:600px){.px{padding-left:24px!important;padding-right:24px!important}.ttl{font-size:28px!important;letter-spacing:-0.8px!important}.hide-sm{display:none!important}.wrap{padding:0!important}}</style></head>'
    || '<body style="margin:0;padding:0;background:#f1f0ea;-webkit-text-size-adjust:100%;">'
    || '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">' || public.h(p ->> 'preheader') || repeat('&#8199;&#65279;&#847; ', 40) || '</div>'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f0ea;"><tr><td class="wrap" align="center" style="padding:36px 12px;">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">'
    -- Header: the wordmark
    || '<tr><td class="px" style="background:' || ink || ';padding:30px 44px 28px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
    || '<td style="font:800 28px/1 ' || f_sans || ';letter-spacing:-1px;color:#ffffff;"><a href="' || public.email_site() || '" style="color:#ffffff;text-decoration:none;">'
    || '<img src="' || public.email_site() || '/brand/zura-email.png" width="106" height="50" alt="zura." style="display:block;border:0;outline:none;width:106px;height:50px;font:800 28px/50px ' || f_sans || ';color:#ffffff;"></a></td>'
    || '<td class="hide-sm" align="right" style="font:600 10px/1 ' || f_mono || ';letter-spacing:1.6px;text-transform:uppercase;color:#8b8a84;">Build &middot; Ship &middot; Demo</td>'
    || '</tr></table></td></tr>'
    || '<tr><td style="background:#d4ff3d;height:4px;line-height:4px;font-size:0;">&nbsp;</td></tr>'
    -- Card
    || '<tr><td style="background:#ffffff;padding-bottom:44px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
    || '<tr><td class="px" style="' || pad || 'padding-top:42px;"><span style="display:inline-block;padding:6px 10px 5px;background:#f1f0ea;font:700 10px/1.3 ' || f_mono || ';letter-spacing:1.6px;text-transform:uppercase;color:#3d3d3a;">'
    || '<span style="color:#7a9a00;">&#9679;</span>&nbsp; ' || public.h(p ->> 'kicker') || '</span></td></tr>'
    || '<tr><td class="px ttl" style="' || pad || 'padding-top:18px;font:800 34px/1.1 ' || f_sans || ';letter-spacing:-1.2px;color:' || ink || ';">' || public.h(p ->> 'title') || '</td></tr>'
    || case when coalesce(p ->> 'intro', '') <> '' then '<tr><td class="px" style="' || pad || 'padding-top:16px;font:400 16px/1.65 ' || f_sans || ';color:#44443f;">' || public.h(p ->> 'intro') || '</td></tr>' else '' end
    || body
    || '</table></td></tr>'
    -- Footer
    || '<tr><td class="px" style="padding:28px 44px 0;">'
    || '<div style="font:800 18px/1 ' || f_sans || ';letter-spacing:-0.6px;color:#3d3d3a;">zura<span style="color:#7a9a00;">.</span></div>'
    || '<div style="padding-top:12px;font:400 12px/1.6 ' || f_sans || ';color:#8b8a84;">' || public.h(coalesce(p ->> 'reason', 'You are getting this email because you have a Zura Hack account.')) || '</div>'
    || '<div style="padding-top:10px;font:600 12px/1.6 ' || f_sans || ';color:#8b8a84;">'
    || '<a href="' || public.email_site() || '" style="color:#5d5c57;text-decoration:none;">zura.com.ng</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;'
    || '<a href="https://x.com/zura_hack" style="color:#5d5c57;text-decoration:none;">X @zura_hack</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;'
    || '<a href="mailto:hack@zura.com.ng" style="color:#5d5c57;text-decoration:none;">hack@zura.com.ng</a></div>'
    || '</td></tr>'
    || '</table></td></tr></table></body></html>';
end;
$$;
