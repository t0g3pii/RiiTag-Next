import dayjs from 'dayjs';
import AdvancedFormat from 'dayjs/plugin/advancedFormat';
import utc from 'dayjs/plugin/utc';

dayjs.extend(AdvancedFormat);
dayjs.extend(utc);

// eslint-disable-next-line unicorn/prefer-export-from
export default dayjs;
