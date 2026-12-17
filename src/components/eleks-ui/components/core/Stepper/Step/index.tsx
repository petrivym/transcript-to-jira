import {
  Step as MuiStep,
  type StepProps as MuiStepProps,
  StepButton as MuiStepButton,
  type StepButtonProps as MuiStepButtonProps,
  StepLabel as MuiStepLabel,
  type StepLabelProps as MuiStepLabelProps
} from '@mui/material';

export interface StepProps extends MuiStepProps {
  children: React.ReactNode;
}

export const Step = ({ children, ...props }: StepProps) => {
  return <MuiStep {...props}>{children}</MuiStep>;
};

export interface StepLabelProps extends MuiStepLabelProps { }

export const StepLabel = ({ ...props }: StepLabelProps) => {
  return <MuiStepLabel {...props} />;
};

export interface StepButtonProps extends MuiStepButtonProps { }

export const StepButton = ({ ...props }: StepButtonProps) => {
  return <MuiStepButton {...props} />;
};
