import { Link as MuiLink, type LinkProps as MuiLinkProps } from '@mui/material';

export interface LinkProps extends MuiLinkProps {
  children: React.ReactNode;
}

export const Link = ({ children, sx, ...props }: LinkProps) => {
  return (
    <MuiLink
      {...props}
      sx={[
        { cursor: 'pointer' },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {children}
    </MuiLink>
  );
};
