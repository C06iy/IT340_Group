# How to Install and Execute in Your Ubuntu Terminal
# 1. Create a scripts folder and save both files:

mkdir -p ~/dossier-logs
sudo nano ~/dossier-logs/log-proxy-errors.sh
sudo nano ~/dossier-logs/log-email-verify.sh

# 2. Make both scripts executable:

sudo chmod +x ~/dossier-logs/log-proxy-errors.sh ~/dossier-logs/log-email-verify.sh

# 3. Run in separate terminal tabs or in the background:
	# Foreground and live separately viewed in two terminal tabs:
~/dossier-logs/log-proxy-errors.sh
~/dossier-logs/log-email-verify.sh
	
	#For Background logging after closing SSH/terminal:
nohup ~/dossier-logs/log-proxy-errors.sh >/dev/null 2>&1 &
nohup ~/dossier-logs/log-email-verify.sh >/dev/null 2>&1 &

# 4. Commands to Read your saved plain-text log files anytime:

tail -f ~/dossier-proxy-errors.log
tail -f ~/dossier-email-verify.log

# 5. Command to kill background logger processes when finished:

pkill -f "log-proxy-errors.sh|log-email-verify.sh"
