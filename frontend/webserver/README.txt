# Apache2 Webserver SSL Certifiction, registration, and tailscale funneling (Assisted with Gemini AI)
# 0. Turn on Magic DNS and HTTPS on connected Tailnet with Admin privileges to allow for HTTPS 
# 1. Generate/renew the Let's Encrypt certificate for your MagicDNS domain into /etc/ssl/dossier/
sudo mkdir -p /etc/ssl/dossier
sudo tailscale cert \
  --cert-file /etc/ssl/dossier/frontend.tail25a145.ts.net.crt \
  --key-file  /etc/ssl/dossier/frontend.tail25a145.ts.net.key \
  frontend.tail25a145.ts.net

# 2. Rename inside /etc/ssl/dossier/ (matches dossier.crt / dossier.key in dossier-ssl.conf) and set permissions
sudo mv /etc/ssl/dossier/frontend.tail25a145.ts.net.crt /etc/ssl/dossier/dossier.crt
sudo mv /etc/ssl/dossier/frontend.tail25a145.ts.net.key /etc/ssl/dossier/dossier.key
sudo chmod 644 /etc/ssl/dossier/dossier.crt
sudo chmod 600 /etc/ssl/dossier/dossier.key
sudo chown root:root /etc/ssl/dossier/dossier.crt /etc/ssl/dossier/dossier.key

# 3. Enable required Apache modules & switch to dossier-ssl.conf
sudo a2enmod ssl proxy proxy_http rewrite headers
sudo a2dissite 000-default dossier
sudo a2ensite dossier-ssl

# 4. Test Apache configuration syntax and reload
sudo apache2ctl configtest && sudo systemctl reload apache2

# 5. Expose local HTTPS (port 443) publicly via Tailscale Funnel in the background
sudo tailscale funnel --bg --https=443 https://localhost:443
sudo tailscale funnel status