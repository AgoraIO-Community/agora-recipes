// Audience-facing catalog categories, in homepage row order.
// Every content/recipes/<slug>/recipe.json names exactly one `category` id from this list.
// Titles and summaries are English i18n keys; translations live in content/i18n/<locale>.json.
export const categories = /** @type {const} */ ([
  { id: "sdk-quickstarts", title: "SDK quickstarts", summary: "Your first working voice agent or video call on each SDK and language." },
  { id: "model-starters", title: "Model & provider starters", summary: "Voice agents built on a specific model or speech provider." },
  { id: "agent-building-blocks", title: "Agent building blocks", summary: "Add one capability to an agent: tools, memory, retrieval, handoff, vision and more." },
  { id: "customer-service-commerce", title: "Customer service & commerce", summary: "Agents that support customers, sell, book and take orders." },
  { id: "healthcare-wellness", title: "Healthcare & wellness", summary: "Clinic assistants, wellness companions and health practice." },
  { id: "education-coaching", title: "Education & coaching", summary: "Tutors, classroom helpers, and language and speaking coaches." },
  { id: "productivity-assistants", title: "Productivity & assistants", summary: "Meeting copilots, automation and hands-free assistants." },
  { id: "games-entertainment", title: "Games & companions", summary: "Voice games, characters, companions and entertainment." },
  { id: "captions-translation", title: "Captions & translation", summary: "Live captions, transcription and real-time translation." },
  { id: "video-audio-streaming", title: "Video, audio & streaming", summary: "Video calls, live streaming, spatial audio and custom media." },
  { id: "devices-robotics", title: "Devices & robotics", summary: "Voice and video on hardware, IoT devices and robots." },
])

export const categoryIds = categories.map(category => category.id)
