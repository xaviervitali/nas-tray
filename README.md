# NAS Tray

Mini tableau de bord d'un NAS Synology dans la barre de menus du Mac.

Un clic sur l'icône ouvre un panneau qui affiche l'utilisation du processeur et de la mémoire, le débit réseau et la température du NAS, avec un historique récent. L'application n'apparaît pas dans le Dock.

## Fonctionnalités

- Connexion au NAS avec le compte DSM (`SYNO.API.Auth`).
- Utilisation CPU (utilisateur et système), mémoire utilisée et libre, débit réseau entrant et sortant (`SYNO.Core.System.Utilization`).
- Informations système et température du processeur (`SYNO.Core.System`).
- Paramètres enregistrés localement : adresse et port du NAS, protocole, interface réseau à surveiller, URL d'un tableau de bord web à ouvrir d'un clic.

## Stack

Electron (process principal, icône de barre de menus, IPC), React et Vite pour l'interface, Tailwind CSS, `electron-store` pour les réglages, `electron-builder` pour produire le `.dmg`.

Les appels à l'API DSM passent par le process principal d'Electron (`ipcMain`), exposés à l'interface par un script `preload`.

## Développement

```bash
npm install
npm run dev     # Vite + Electron
npm run build   # build de l'interface et .dmg dans release/
npm run icon    # régénère les icônes
```

Au premier lancement, ouvrez **Paramètres** pour saisir l'adresse de votre NAS.
