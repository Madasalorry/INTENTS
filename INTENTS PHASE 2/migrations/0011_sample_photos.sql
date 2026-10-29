-- Sample profiles need one photo so the required-photo filter still shows them.

update profiles
set photos = '["/uploads/sample.svg"]'::jsonb, photo = 'has'
where is_sample and jsonb_array_length(coalesce(photos, '[]'::jsonb)) = 0;
