export const BASE_ANALYSIS_PROMPT = `\
Analyze the following content and provide a structured analysis with these sections:

## Summary

A concise 2-3 sentence summary of the main argument or topic.

## Key Points

- Bullet points of the most important ideas, claims, or insights.

## Insights

- Non-obvious takeaways, implications, or connections to broader trends.
- What makes this content valuable or unique?

## References

- Any notable people, companies, projects, or resources mentioned.

## Keywords

- 3-8 lowercase single-word keywords that best describe what this content is about.
- Output as a comma-separated list on one line.

## Classification

Classify this content on each dimension below. Output exactly one value per line in "key: value" format.

- source_type: where this content originates (e.g. twitter, rss, newsletter, podcast, blog, forum, documentation, news-site)
- resource_type: structural form of the content (e.g. thread, single-post, page, document, video-transcript, conversation, listicle)
- content_type: genre or format (e.g. article, blog-post, tutorial, opinion, photo, link-roundup, case-study, announcement, review, interview)
- sentiment: author's stance (one of: advocating, critiquing, neutral, comparing, mixed)
- depth: how deep the content goes (one of: shallow, moderate, deep, reference)
- audience_level: intended audience (one of: beginner, intermediate, expert)
- temporal_relevance: how time-sensitive (one of: evergreen, time-sensitive, dated)
- actionability: what the reader can do with it (one of: informational, tutorial, opinion, reference)
- domain: broad category (e.g. tech, design, business, science, culture, finance, health, education)

Be concise and direct. Focus on substance over meta-commentary.`;
