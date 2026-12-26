-- The alt text of the picture on "I feel therefore the oneness is", written
-- out in full now that the picture is here: the picture is mostly words. A
-- new migration, so it applies whether or not 0022 has already run.
UPDATE opinion_articles SET image_alt = 'A starry night sky with these words. “I think therefore I am,” struck through. “I feel therefore the oneness is. Feel with the body, and you know. Think with the mind, and you believe. Believing has to convince, knowing needs no convincing.” Simply Curious, iamsimplycurious.com.'
  WHERE id = 'i-feel-therefore-the-oneness-is' AND image_alt = 'A starry sky, with Descartes’ line “I think therefore I am” struck through.';
