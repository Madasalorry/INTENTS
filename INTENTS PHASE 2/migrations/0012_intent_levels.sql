-- Replace the old profile intent set. Token interest levels are untouched.

update profiles set intent = 'relationship' where intent in ('serious');
update profiles set intent = 'explore' where intent in ('open', 'exploring');
update profiles set intent = 'nsa' where intent = 'fun';
update profiles set intent_dealbreaker = 'relationship' where intent_dealbreaker = 'serious';
update profiles set intent_dealbreaker = 'explore' where intent_dealbreaker in ('open', 'exploring');
update profiles set intent_dealbreaker = 'nsa' where intent_dealbreaker = 'fun';
