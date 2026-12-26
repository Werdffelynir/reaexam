README.md



#
```bash

ln -sfn /var/app/rea/src /var/app/reaexam/node_modules/rea
ln -sfn /var/app/rea/src /var/app/gamemor/node_modules/rea


rm -rf /var/app/gamemor/node_modules \
  && ln -sfn /var/app/reajs/node_modules /var/app/gamemor/node_modules \
  && ln -sfn /var/app/reajs/src /var/app/gamemor/node_modules/rea



grep -rnE "ReaComponent|KeyboardManager|Ut\.js" /var/app/game/src /var/app/reajs/src

grep -rnE --exclude-dir=node_modules "ReaComponent|KeyboardManager|Ut\.js" /var/app/reaexam



find /var/app/reaexam/src -type f -name "*.js" -exec sed -i 's|"/rea/|"rea/|g; s|'\''/rea/|'\''rea/|g; s|"../../rea/|"rea/|g' {} +





ln -s /var/app/rea/rea /var/app/reaexam/rea
ln -s /var/app/rea/node_modules /var/app/reaexam/node_modules

```
