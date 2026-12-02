// outsource dependencies
import { siTelegram } from "simple-icons";

type TelegramIconProps = {
    size?: number;
};

export default function TelegramIcon({ size = 18 }: TelegramIconProps) {
    return (
        <svg
            aria-hidden
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
        >
            <path d={siTelegram.path} />
        </svg>
    );
}
