# Clark Iron Erectors Inc - Commercial Homepage

Official marketing website for **Clark Iron Erectors Inc**, a commercial structural steel contractor based in Leander, Texas.

## 🎯 Positioning

This homepage is built with a **GC-first approach** — designed to speak directly to General Contractors, Construction Managers, and Commercial Developers.

**Primary Audience:** General Contractors, Construction Managers, Developers
**Primary Goal:** Drive bid requests with clear scope and plan-driven language
**Tone:** Professional, operational, credible (no homeowner marketing)

## 🏗️ Core Message

> "Plan-driven steel erection with clean scope, fast responses, and field coordination that keeps your job moving."

## 📦 What's Included

- **Single-page responsive homepage** with 7 strategic sections
- **Hero background:** Crane + precast panels jobsite photo (dark gradient overlay)
- **Commercial service positioning:** Structural steel, misc steel, rooftop equipment support, PEMB erection
- **GC workflow messaging:** What to send for bids, what you get in return, execution practices
- **Strong CTA funnel:** Request a Bid / Send Plans (no "free estimates")
- **Clean, modern design:** Mobile-responsive, fast-loading, no framework dependencies

## 🚀 Quick Start

1. **Add your hero image:**
   - Save crane/precast photo as `images/crane-precast-hero.jpg`
   - See `SETUP.md` for detailed instructions

2. **Open in browser:**
   - Simply open `index.html`
   - For the website assistant, run `node --env-file=.env.local agent/server.mjs` with Node 22 or later and open `http://127.0.0.1:8080/`.

3. **Customize contact info:**
   - Update phone, email, location in `index.html`

Set `ANTHROPIC_API_KEY` in the local `.env.local` file to preview with Claude. The default is Claude Haiku 5.5, and `CLAUDE_MODEL` can override it. The server can also use `OPENAI_API_KEY` when the Claude key is absent.

For Railway, deploy the `agent/` directory as the service root and set `ANTHROPIC_API_KEY` as a private service variable. The API exposes `/health` and `/api/chat`. Use `CHAT_CLIENT_IP_HEADER=x-real-ip` with Railway's public proxy. Point `data-endpoint` on `#site-chat-launch` at the service's HTTPS `/api/chat` endpoint to enable chat on GitHub Pages. Each server instance has a configurable `CHAT_DAILY_LIMIT`.

## 📁 Structure
Clark-Iron-webpage/
├── index.html # 7-section homepage
├── css/styles.css # Hero treatment + all styling
├── js/main.js # Smooth scroll + interactions
├── images/ # [ADD YOUR HERO IMAGE HERE]
├── SETUP.md # Detailed setup guide
└── README.md # This file


## ✅ Design Requirements Met

- [x] Commercial / GC-first positioning (no residential)
- [x] Single hero background with dark gradient overlay
- [x] Strong CTA: Request a Bid / Send Plans
- [x] Operational tone (plan-driven, scope clarity, coordination)
- [x] No "free estimates" language
- [x] Services speak to GC workflow
- [x] "For General Contractors" section included
- [x] Responsive design for all devices

## 🎨 Key Features

### Hero Section
- Full-width background: Crane + precast jobsite photo
- Dark left-weighted gradient for text legibility
- Primary CTA: "REQUEST A BID / SEND PLANS"
- 3 trust bullets (schedule, scope, safety)

### GC Trust Strip
- 4 credibility signals
- Plan-driven bids | Clear scope | Safety-first | Responsive communication

### Services (Commercial Only)
- Structural Steel Erection
- Miscellaneous Structural Steel
- Rooftop Equipment Support Steel
- PEMB Steel Erection
- Tilt-Wall Erection

### For General Contractors Section
- **What to Send:** Plans, addenda, bid date, constraints
- **What You Get:** Scope summary, assumptions, RFIs, coordination notes
- Closer: "If something isn't defined, we surface it early..."

### Project Types
- Retail shells
- Medical facilities
- Schools
- Warehouses
- Remodels with rooftop equipment

## 📱 Responsive

Fully responsive across:
- Desktop (1200px+)
- Tablet (768px - 1199px)
- Mobile (< 768px)

## 🔧 Technology

- **HTML5** semantic markup
- **CSS3** Grid + Flexbox (no frameworks)
- **Vanilla JavaScript** (no jQuery, no React)
- **Zero dependencies** (fast load, easy to maintain)

## 📞 Contact

**Clark Iron Erectors Inc**
Cedar Park, TX 78613
Phone: (737) 427-3867
Bidding: arron@clarkironerectors.com
Partnerships: sean@clarkironerectors.com
Field Ops: troy@clarkironerectors.com

---

**Built for contractors who value clarity over buzzwords.**
