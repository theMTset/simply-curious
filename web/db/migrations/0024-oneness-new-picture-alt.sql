-- The picture on "I feel therefore the oneness is" is now the art nouveau
-- one (woman against a tree, glowing roots), replacing the starry words
-- picture, so its alt text describes the new picture. It applies whether
-- the article still has 0022's alt text or 0023's, and leaves an edited one.
UPDATE opinion_articles SET image_alt = 'An art nouveau illustration with the words “I feel therefore the oneness is” at the top, in a border of lilies and ginkgo leaves. A woman with closed eyes leans her head against a large tree trunk, her hand resting on the ground, and glowing golden roots spread from her hand under the earth, linking her to a forest of trees.'
  WHERE id = 'i-feel-therefore-the-oneness-is' AND image_alt IN (
    'A starry sky, with Descartes’ line “I think therefore I am” struck through.',
    'A starry night sky with these words. “I think therefore I am,” struck through. “I feel therefore the oneness is. Feel with the body, and you know. Think with the mind, and you believe. Believing has to convince, knowing needs no convincing.” Simply Curious, iamsimplycurious.com.'
  );
