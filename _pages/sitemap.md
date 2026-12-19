---
title: "Sitemap"
permalink: /sitemap/
---

[XML sitemap]({{ '/sitemap.xml' | relative_url }})

{% for post in site.pages %}
  {% if post.title and post.sitemap != false %}
    {% include archive-single.html %}
  {% endif %}
{% endfor %}
