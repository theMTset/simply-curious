// The resources the Mapping Emotions page points to, each in its own form.
// Static, from the old site: links and one remote preview, nothing embedded.
import type { Html } from "effect/ui/html"
import { ExternalLink } from "./articleViews.ts"

export const emotionVisualSources = {
  circumplex: "https://commons.wikimedia.org/wiki/File:Circumplex_model_of_emotion.svg",
  preview:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Circumplex_model_of_emotion.svg/500px-Circumplex_model_of_emotion.svg.png",
  license: "https://creativecommons.org/licenses/by-sa/4.0/",
  cnvc: "https://www.cnvc.org/images/pdf/Feelings-Needs-CNVC.pdf",
  wheel: "https://openemotionwheel.com/",
  wheelAbout: "https://openemotionwheel.com/about/"
} as const

export const EmotionSources = <Msg>(h: Html.H<Msg>) =>
  h.section.class("emotion-sources").attr("aria-labelledby", "emotion-source-heading").children(
    h.h2.id("emotion-source-heading").children("Explore the frameworks in their own form"),
    h.p(
      "These resources organize feelings in different ways. They are not a combined map, a diagnosis, or a ranking of people. The teaching diagrams above explain particular questions; the resources below keep their own authorship and meanings."
    ),
    h.section.class("emotion-source-card").children(
      h.h3("A circumplex illustration"),
      h.p(
        "Russell’s model describes valence and arousal. Its positions are illustrative, not measurements of a visitor’s feelings. Open the source to see the labels at full size."
      ),
      h.figure(
        h.a.class("emotion-source-preview").attrs({
          href: emotionVisualSources.circumplex,
          target: "_blank",
          rel: "noopener noreferrer"
        }).children(
          h.img.attrs({
            src: emotionVisualSources.preview,
            width: "500",
            height: "500",
            loading: "lazy",
            referrerpolicy: "no-referrer",
            alt:
              "A circular field places illustrative emotion labels around horizontal unpleasant-to-pleasant valence and vertical low-to-high arousal axes. Open the Wikimedia source for full-size labels."
          })
        ),
        h.figcaption(
          "Circumplex model of emotion — mrAnmol (2023), Wikimedia Commons. ",
          ExternalLink(h, emotionVisualSources.license, "CC BY-SA 4.0"),
          ". Unmodified image, served from Wikimedia at a responsive size, with its original colors and labels on a light panel."
        )
      ),
      h.p(
        ExternalLink(h, emotionVisualSources.circumplex, "Open the original, full-size image"),
        " — this link works even if the preview doesn’t load."
      )
    ),
    h.section.class("emotion-source-card").children(
      h.h3("Feeling and need vocabulary: CNVC inventory"),
      h.p(
        "The Center for Nonviolent Communication’s inventory offers vocabulary for feelings and needs. It is an inventory to explore, not a wheel or a hierarchy of virtues. The original four-page PDF is linked intact; its words, layout and colors are not reconstructed here."
      ),
      h.p(ExternalLink(h, emotionVisualSources.cnvc, "Open the original Feelings and Needs inventory (PDF)")),
      h.p.class("emotion-source-credit").children(
        "Credit: The Center for Nonviolent Communication © 2023; www.CNVC.org; cnvc@cnvc.org. The document permits sharing or copying with this requested credit; no adaptation or recoloring is asserted."
      )
    ),
    h.section.class("emotion-source-card").children(
      h.h3("A contemporary vocabulary wheel: OpenEmotionWheel"),
      h.p(
        "David Thorpe’s OpenEmotionWheel is a modern creator’s arrangement, with disclosed AI assistance and author review. It is not Gloria Willcox’s original wheel. Its groupings also include appraisals and relational experiences; they are not adopted as the catalog’s universal structure."
      ),
      h.p(
        ExternalLink(h, emotionVisualSources.wheel, "Explore the original interactive wheel"),
        " · ",
        ExternalLink(h, emotionVisualSources.wheelAbout, "Read the creator, version and license information")
      ),
      h.p.class("emotion-source-credit").children(
        "Image resource courtesy of OpenEmotionWheel.com, David Thorpe, ",
        ExternalLink(h, emotionVisualSources.license, "CC BY-SA 4.0"),
        ". No image is copied or modified here."
      )
    )
  )
