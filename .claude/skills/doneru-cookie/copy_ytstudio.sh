#TIMEOUT=600
#!/bin/sh
# ytstudio の Chrome（~/cdp-ytstudio）を ~/cdp-doneruyt に写す。SKILL.md 7章「ytstudio の写しで戻るかを見る」。
# 写したあとは DONERU_CHROME=doneruyt で remote_refresh.sh を回す。ytstudio の本物には触らない。
# ytstudio の Chrome が動いているあいだは写さない（中身が書きかけのまま写る）。列 ytstudio の札を取ってから回す
if pgrep -f "user-data-dir=/home/ubuntu/cdp-ytstudio" >/dev/null; then echo "STOP: ytstudio の Chrome が動いている。写さない"; exit 3; fi
rm -rf /home/ubuntu/cdp-doneruyt
rsync -a --exclude='Default/Cache' --exclude='Default/Code Cache' --exclude='Default/GPUCache' \
  --exclude='Default/Service Worker/CacheStorage' --exclude='Default/component_crx_cache' --exclude='Singleton*' \
  /home/ubuntu/cdp-ytstudio/ /home/ubuntu/cdp-doneruyt/
chown -R ubuntu:ubuntu /home/ubuntu/cdp-doneruyt
echo "copied: $(du -sh /home/ubuntu/cdp-doneruyt | cut -f1)"
