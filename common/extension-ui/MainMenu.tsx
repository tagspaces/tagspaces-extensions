import { useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Checkbox from '@mui/material/Checkbox';
import Radio from '@mui/material/Radio';
import Fab from '@mui/material/Fab';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import Link from '@mui/material/Link';
import MoreIcon from '@mui/icons-material/MoreVert';
import AboutIcon from '@mui/icons-material/Info';
import DialogCloseButton from './DialogCloseButton';
import { sendMessageToHost } from './host';
import './extension-ui.css';

export type MainMenuItem = {
  id: string;
  icon?: ReactNode;
  name: string;
  action: () => void;
  /** Makes the item a toggle: a checkbox shows its state, the menu stays open on click */
  checked?: boolean;
  /** Shows the toggle state as a radio button, for one of several exclusive options */
  radio?: boolean;
  disabled?: boolean;
  /** Draws a separator line below the item */
  divider?: boolean;
};

const SOURCE_LINK = 'https://github.com/tagspaces/tagspaces-extensions';

function openLinkExternally(link: string) {
  sendMessageToHost({ command: 'openLinkExternally', link });
}

/**
 * Floating action button opening the extension menu. An "About" item, whose
 * dialog links to `helpLink`, is always appended. Picking an item closes the
 * menu, except for toggles (items with `checked`), which show a checkbox (or a
 * radio button, with `radio`) instead.
 */
export default function MainMenu({
  menuItems,
  helpLink,
}: {
  menuItems: MainMenuItem[];
  helpLink: string;
}) {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [isAboutOpen, setAboutOpen] = useState(false);

  const items: MainMenuItem[] = [
    ...menuItems,
    {
      id: 'about',
      icon: <AboutIcon />,
      name: t('about'),
      action: () => setAboutOpen(true),
    },
  ];

  return (
    <>
      <Menu
        id="mainMenuId"
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
      >
        {items.map((item) => {
          const isToggle = item.checked !== undefined;
          const Indicator = item.radio ? Radio : Checkbox;
          return (
            <MenuItem
              key={item.id}
              data-tid={item.id + 'TID'}
              role={
                isToggle
                  ? item.radio
                    ? 'menuitemradio'
                    : 'menuitemcheckbox'
                  : 'menuitem'
              }
              aria-checked={isToggle ? item.checked : undefined}
              disabled={item.disabled}
              divider={item.divider}
              onClick={() => {
                if (!isToggle) setAnchorEl(null);
                item.action();
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText>{item.name}</ListItemText>
              {isToggle && (
                // display only: the click is handled by the MenuItem
                <Indicator
                  size="small"
                  checked={item.checked}
                  tabIndex={-1}
                  // no padding, so toggle rows are as high as the other items
                  sx={{ ml: 2, p: 0, pointerEvents: 'none' }}
                  slotProps={{ input: { 'aria-hidden': true } }}
                />
              )}
            </MenuItem>
          );
        })}
      </Menu>
      <Fab
        id="extFabMenu"
        data-tid="mainMenuTID"
        color="primary"
        aria-label="open extension menu"
        style={{
          position: 'absolute',
          right: 20,
          bottom: 20,
          width: 50,
          height: 50,
        }}
        onClick={(event) => setAnchorEl(event.currentTarget)}
      >
        <MoreIcon />
      </Fab>
      <Dialog
        data-tid="AboutDialogTID"
        open={isAboutOpen}
        onClose={() => setAboutOpen(false)}
        aria-labelledby="about-dialog-title"
      >
        <DialogTitle id="about-dialog-title">
          {t('aboutTitle')}
          <DialogCloseButton onClick={() => setAboutOpen(false)} />
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {/* <link/> in the translation is replaced by this repository link */}
            <Trans
              i18nKey="aboutLicense"
              components={{
                link: (
                  <Link
                    href={SOURCE_LINK}
                    onClick={(event) => {
                      event.preventDefault();
                      openLinkExternally(SOURCE_LINK);
                    }}
                  >
                    github.com/tagspaces/tagspaces-extensions
                  </Link>
                ),
              }}
            />
          </DialogContentText>
        </DialogContent>
        <DialogActions style={{ justifyContent: 'space-between' }}>
          <Button
            color="primary"
            variant="outlined"
            onClick={() => openLinkExternally(helpLink)}
          >
            {t('help')}
          </Button>
          <Button
            data-tid="AboutDialogOkTID"
            color="primary"
            variant="contained"
            onClick={() => setAboutOpen(false)}
          >
            {t('ok')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
