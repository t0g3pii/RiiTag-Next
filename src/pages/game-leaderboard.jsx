import { Col, Container, Row } from 'react-bootstrap';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { NextSeo } from '@/components/shared/Seo';
import { getGameLeaderboard, getGameLeaderboardSearch } from '@/lib/riitag/leaderboard';
import GameLeaderboardCard from '@/components/leaderboard/GameLeaderboardCard';
import { TOTAL_GAMES_ON_LEADERBOARD } from '@/lib/constants/miscConstants';
import Pagination from '@/components/shared/Pagination';
import ENV from '@/lib/constants/environmentVariables';

const limit = TOTAL_GAMES_ON_LEADERBOARD;

export async function getServerSideProps({ query }) {
  const rawPage = Array.isArray(query.page) ? query.page[0] : query.page;
  const rawSearch = Array.isArray(query.search)
    ? query.search[0]
    : query.search;
  let page = rawPage === undefined ? 1 : Number.parseInt(rawPage, 10);
  if (Number.isNaN(page) || page <= 0) {
    page = 1;
  }

  const normalizedSearch =
    rawSearch === 'null' || rawSearch === undefined ? '' : rawSearch.trim();

  let leaderboard;
  let totalGames;
  if (normalizedSearch === '') {
    [totalGames, leaderboard] = await getGameLeaderboard(page, limit);
  } else {
    [totalGames, leaderboard] = await getGameLeaderboardSearch(
      page,
      limit,
      normalizedSearch
    );
  }

  const totalPages = Math.ceil(totalGames / limit);

  return {
    props: {
      page,
      totalPages,
      initialSearch: normalizedSearch,
      leaderboard: structuredClone(leaderboard),
    },
  };
}

function updateURLPageParameter(pageNumber, search) {
  const parameters = new URLSearchParams(globalThis.location.search);
  parameters.set('page', pageNumber);
  if (search && search.trim() !== '') {
    parameters.set('search', search.trim());
  } else {
    parameters.delete('search');
  }
  const newURL = `${globalThis.location.pathname}?${parameters.toString()}`;
  globalThis.history.replaceState({}, '', newURL);
  globalThis.location.reload();
}

function handlePageClick(event) {
  const newPage = event.selected + 1;
  const searchParameters = new URLSearchParams(globalThis.location.search);
  const currentSearchQuery = searchParameters.get('search');
  updateURLPageParameter(newPage, currentSearchQuery);
}

function GameLeaderboardPage({ page, totalPages, leaderboard, initialSearch }) {
  const [currentPage, setCurrentPage] = useState();
  const games = leaderboard;
  const [searchQuery, setSearchQuery] = useState(initialSearch);

  // Fallback-Wert während SSR
  const actualPage = currentPage ?? page;

  useEffect(() => {
    setCurrentPage(page);
  }, [page]);

  const handleFormSubmit = (event) => {
    event.preventDefault();
    updateURLPageParameter(1, searchQuery);
  };

  const handleInputChange = (event) => {
    setSearchQuery(event.target.value);
  };

  const canonicalParameters = new URLSearchParams();
  canonicalParameters.set('page', String(actualPage));
  if (initialSearch) {
    canonicalParameters.set('search', initialSearch);
  }
  const canonicalUrl = `${ENV.BASE_URL}/game-leaderboard?${canonicalParameters.toString()}`;

  return (
    <Container>
      <NextSeo
        title="Leaderboard"
        description="See what people have played the most while connected to their RiiTag!"
        canonical={canonicalUrl}
        openGraph={{
          url: canonicalUrl,
        }}
      />

      <Row className="mb-4">
        <Col className="d-flex justify-content-center">
          <form onSubmit={handleFormSubmit} className="d-flex w-100 w-md-50 mx-auto">
            <div className="input-group shadow-sm">
              <input
                type="text"
                className="form-control border-end-0"
                value={searchQuery}
                onChange={handleInputChange}
                placeholder="Search for games..."
                aria-label="Search for games"
              />
              <button className="btn btn-primary rounded-end" type="submit">
                Search
              </button>
            </div>
          </form>
        </Col>
      </Row>

      <br />

      {games.length === 0 ? (
        <Row>
          <Col className="text-center">
            <p className="h2">No games were played yet!</p>
          </Col>
        </Row>
      ) : (
        <>
          <Row className="mb-4 row-cols-1 row-cols-xl-3 row-cols-md-2 g-4">
            {games.map((game, index) => (
              <GameLeaderboardCard
                key={game.game_pk}
                game={game}
                position={limit * (actualPage - 1) + index + 1}
              />
            ))}
          </Row>

          <Pagination
            currentPage={actualPage - 1} // zero-based
            handlePageClick={handlePageClick}
            totalPages={totalPages}
          />
        </>
      )}
    </Container>
  );
}

GameLeaderboardPage.propTypes = {
  page: PropTypes.number.isRequired,
  totalPages: PropTypes.number.isRequired,
  leaderboard: PropTypes.arrayOf(PropTypes.object).isRequired,
  initialSearch: PropTypes.string,
};

GameLeaderboardPage.defaultProps = {
  initialSearch: '',
};

export default GameLeaderboardPage;
