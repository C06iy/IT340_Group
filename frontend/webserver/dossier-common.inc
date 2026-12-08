# /etc/apache2/dossier-common.inc -- Shared configuration for Dossier VirtualHosts
# Included inside <VirtualHost *:443> (and *:80 fallback if needed).
# Required modules: sudo a2enmod ssl proxy proxy_http rewrite headers

DocumentRoot /var/www/dossier

<Directory /var/www/dossier>
    # Disable directory listings; ignore .htaccess for speed and security
    Options -Indexes +FollowSymLinks
    AllowOverride None
    Require all granted
</Directory>

# Forward Tailscale Funnel / reverse-proxy protocol and host headers to Node.js backend
RequestHeader set X-Forwarded-Proto "https"
RequestHeader set X-Forwarded-For "%{REMOTE_ADDR}s"

# Reverse proxy /api/* requests to the backend node over the Tailscale network (100.87.144.102)
# Direct external access to PostgreSQL remains strictly isolated.
ProxyPreserveHost Off
ProxyPass        /api/ http://100.87.144.102:3000/api/
ProxyPassReverse /api/ http://100.87.144.102:3000/api/

RewriteEngine On

# Subdomain & Subfolder Pretty URLs (Deliverables 2, 3, and 5):
# Maps /site/<username>/verification -> /verify.html
# Maps /site/<username>/view         -> /view.html
# Maps /site/<username>              -> /profile.html
RewriteRule ^/site/([a-z0-9_]{4,15})(\.dossier)?/verification/?$ /verify.html  [NC,L]
RewriteRule ^/site/([a-z0-9_]{4,15})(\.dossier)?/view/?$         /view.html    [NC,L]
RewriteRule ^/site/([a-z0-9_]{4,15})(\.dossier)?/?$              /profile.html [NC,L]

# Optional wildcard host routing if custom DNS (e.g., alice.dossier.org) points to Tailscale Funnel
RewriteCond %{HTTP_HOST} ^(?!www\.|frontend\.)([a-z0-9_]+)\.(dossier\.org|tail25a145\.ts\.net)$ [NC]
RewriteRule ^/$ /profile.html?u=%1 [QSA,L]

# Security & Content-Security-Policy Headers
# 'unsafe-eval' allows Vue 3 in-browser template compilation; user websites run inside <iframe sandbox="">
Header always set X-Content-Type-Options "nosniff"
Header always set X-Frame-Options "SAMEORIGIN"
Header always set Referrer-Policy "strict-origin-when-cross-origin"
Header always set Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self' https://*.ts.net; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"
