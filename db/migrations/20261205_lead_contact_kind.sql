begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- #2908: a WhatsApp ad enquiry can start as a chat or as a call; Meta counts only chats. contact_kind lets the
-- owner log a call as a real enquiry (same source, so every existing count, undo and erase path still applies),
-- and qualified_answer holds the one qualifying answer (roof, bill, timeline) in the owner's words.
-- Additive: existing rows are chats. RLS is unchanged ("leads: all own").
alter table public.leads add column if not exists contact_kind text not null default 'chat';
alter table public.leads drop constraint if exists leads_contact_kind_check;
alter table public.leads add constraint leads_contact_kind_check check (contact_kind in ('chat', 'call'));
alter table public.leads add column if not exists qualified_answer text;
alter table public.leads drop constraint if exists leads_qualified_answer_check;
alter table public.leads add constraint leads_qualified_answer_check check (qualified_answer is null or length(qualified_answer) <= 200);

commit;
