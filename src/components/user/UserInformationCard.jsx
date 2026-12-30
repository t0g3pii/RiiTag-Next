import { Button, Card } from 'react-bootstrap';
import PropTypes from 'prop-types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faQuestionCircle } from '@fortawesome/free-solid-svg-icons';
import Link from 'next/link';
import dayjs from '@/lib/dayjs';
import { DATE_FORMAT } from '@/lib/constants/miscConstants';
import { OVERLAYS } from '@/lib/constants/forms/overlays';
import { COINS } from '@/lib/constants/forms/coins';
import { FLAGS } from '@/lib/constants/forms/flags';
import { FONTS } from '@/lib/constants/forms/fonts';
import { COVER_REGIONS } from '@/lib/constants/forms/coverRegions';
import { COVER_TYPES } from '@/lib/constants/forms/coverTypes';

// Old accounts can have settings which are no longer on the list
const getLabel = (options, value) =>
  options.find((option) => option.value === value)?.label ?? value;

function UserInformationCard({ user, isLoggedIn }) {
  return (
    <Card className="mb-3" bg="secondary" text="white">
      <Card.Header as="h5">User Information</Card.Header>
      <Card.Body>
        <ul className="list-unstyled m-0">
          <li>
            <strong>Name:</strong> {user.name_on_riitag}
          </li>
          {dayjs(user.created_at).format(DATE_FORMAT) === "4th August 2022" ? ("") : (<li><strong>Registered:</strong>{' '} {dayjs(user.created_at).format(DATE_FORMAT)}</li>)}
          <li>
            <strong>Overlay:</strong>{' '}
            {getLabel(OVERLAYS, user.overlay)}
          </li>
          <li>
            <strong>Background:</strong> {user.background}
          </li>
          <li>
            <strong>Coin:</strong>{' '}
            {getLabel(COINS, user.coin)}
          </li>
          <li>
            <strong>Flag:</strong>{' '}
            {getLabel(FLAGS, user.flag)}
          </li>
          <li>
            <strong>Font:</strong>{' '}
            {getLabel(FONTS, user.font)}
          </li>
          <li>
            <strong>Cover Region:</strong>{' '}
            {getLabel(COVER_REGIONS, user.cover_region)}
          </li>
          <li>
            <strong>Cover Type:</strong>{' '}
            {getLabel(COVER_TYPES, user.cover_type)}
          </li>
        </ul>
        {isLoggedIn && (
          <div>
            <hr />
            <div className="d-flex justify-content-between">
              <a
                href="https://wii.guide/riitag"
                target="_blank"
                rel="noreferrer noopener"
              >
                <Button variant="outline-light">
                  <FontAwesomeIcon className="me-1" icon={faQuestionCircle} />{' '}
                  How to Use
                </Button>
              </a>

              <Link href="/edit" passHref>
                <Button variant="primary">
                  <FontAwesomeIcon className="me-1" icon={faPen} /> Edit Tag
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

UserInformationCard.propTypes = {
  user: PropTypes.object.isRequired,
  isLoggedIn: PropTypes.bool.isRequired,
};

export default UserInformationCard;
