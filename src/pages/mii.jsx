import { Col, Container, Row } from 'react-bootstrap';
import PropTypes from 'prop-types';
import { NextSeo } from '@/components/shared/Seo';
import { withSession } from '@/lib/iron-session';
import prisma from '@/lib/db';
import EditYourMiiCard from '@/components/mii/EditYourMiiCard';
import ENV from '@/lib/constants/environmentVariables';

export const getServerSideProps = withSession(async ({ req }) => {
  const username = req.session?.username;

  if (!username) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  const miiInfo = await prisma.user.findUnique({
    where: {
      username,
    },
    select: {
      mii_type: true,
      mii_data: true,
      cmoc_entry_no: true,
    },
  });

  if (!miiInfo) {
    req.session.destroy();
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  return { props: { miiInfo, loadedAt: Date.now() } };
});

function MiiPage({ miiInfo, loadedAt }) {
  return (
    <Container>
      <NextSeo
        title="Edit Mii"
        openGraph={{
          url: `${ENV.BASE_URL}/mii`,
        }}
      />
      <Row>
        <Col>
          <EditYourMiiCard miiInfo={miiInfo} loadedAt={loadedAt} />
        </Col>
      </Row>
    </Container>
  );
}

MiiPage.propTypes = {
  miiInfo: PropTypes.object.isRequired,
  loadedAt: PropTypes.number.isRequired,
};

export default MiiPage;
