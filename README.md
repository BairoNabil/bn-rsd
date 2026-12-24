# BN RSD — HPLC %RSD Calculator

Fast, clean, offline-ready **Relative Standard Deviation (`%RSD`)** calculator designed for chromatography & pharmaceutical QC laboratories.

**Created by M Nabil**

## Features
- **Live `%RSD` & Sample `SD (n − 1)` Calculation** per USP / ICH chromatography system suitability standards
- **Pass / Out of Limit Indicator** with customizable acceptance threshold (default `≤ 2%`)
- **Mean, Min & Max Peak Area** with automatic injection index (`#01`, `#02`, ...)
- **Paste Column** directly from **ChemStation, Empower, Chromeleon, or Excel** (supports thousands separators like `1,485,200`)
- **Share / Copy Report** in one tap
- **Installable PWA & Offline Ready** — works on Android, iPhone, and Desktop with zero dependencies

## Deploy on GitHub Pages (Free Public Link)
1. Create a new public repository on GitHub (for example: `bn-rsd`).
2. Push this folder to the `main` branch:
   ```bash
   git remote add origin https://github.com/BairoNabil/bn-rsd.git
   git push -u origin main
   ```
3. In your GitHub repository, open **Settings → Pages**:
   - Under **Build and deployment → Source**, choose **Deploy from a branch**.
   - Select **`main`** and **`/ (root)`**, then click **Save**.
4. Wait ~1 minute — your app will be live at:
   `https://baironabil.github.io/bn-rsd/`
