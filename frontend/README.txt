Frontend Coding Configuration Scheme Utilizing Gemini AI assistance
/etc/apache2/
├── dossier-common.inc   <-- Reverse proxy requests backend over Tailscale network, redundancy to Port 80 if port 443 fails
├── sites-available/
    ├── dossier-ssl.conf <-- Holds SSL crt and key, servername, and modern TLS protocol 
    ├── dossier.conf     <-- Redirects all Port 80 traffic to HTTPS on Tailscale Magic DNS

/var/www/dossier/
├── index.html
├── login.html
├── register.html
├── verify.html
├── profile.html
├── view.html
├── styles.css
├── vue.global.prod.min.js
└── js/
    ├── core.js            <-- API wrapper, JWT session, URL router, iframe sandbox
    ├── header.js          <-- Shared Vue <site-header> + Dossier & Serper LinkedIn search
    └── pages/
        ├── home.js        <-- Deliverable 9: 3 Newly created subdomain profiles (left-to-right)
        ├── register.js    <-- Deliverable 1: Registration + popup banner
        ├── login.js       <-- Deliverable 2 & 3: Sign-in + subfolder lock redirect
        ├── verify.js      <-- Deliverable 2: /site/<user>/verification 6-digit gate
        ├── view.js        <-- Deliverable 5: /site/<user>/view full static site viewer
        └── profile.js     <-- Deliverables 3,4,5,6,7: Dashboard, comments, ratings, builder, PDF export